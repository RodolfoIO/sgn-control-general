begin;

alter table inventario.vales_entregas_correo
  drop constraint vales_entregas_correo_estado_check,
  add constraint vales_entregas_correo_estado_check
    check (estado in ('reservado', 'confirmado_proveedor', 'enviado', 'fallido'));

create function public.inventario_validar_envio_vale(p_vale_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para enviar vales';
  end if;

  if not exists (
    select 1
    from inventario.vales_traslado
    where id = p_vale_id and estado in ('borrador', 'trasladado')
  ) then
    raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío';
  end if;
end;
$$;

create function public.inventario_reservar_entrega_vale_interna(
  p_vale_id uuid,
  p_clave_idempotencia uuid,
  p_solicitado_por uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
  v_intento inventario.vales_entregas_correo%rowtype;
begin
  if p_solicitado_por is null or p_clave_idempotencia is null then
    raise exception using errcode = '22023', message = 'El usuario y la clave de idempotencia son obligatorios';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null or v_vale.estado not in ('borrador', 'trasladado') then
    raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío';
  end if;

  select * into v_intento
  from inventario.vales_entregas_correo
  where vale_id = p_vale_id and clave_idempotencia = p_clave_idempotencia
  for update;

  if v_intento.id is not null then
    return jsonb_build_object(
      'intento_id', v_intento.id,
      'estado', v_intento.estado,
      'fecha_traslado', v_vale.fecha_traslado
    );
  end if;

  if exists (
    select 1 from inventario.vales_entregas_correo
    where vale_id = p_vale_id and estado in ('reservado', 'confirmado_proveedor')
  ) then
    raise exception using errcode = '55P03', message = 'El vale ya tiene un envío en curso';
  end if;

  if v_vale.estado = 'borrador' and not exists (
    select 1 from inventario.vales_bienes where vale_id = p_vale_id
  ) then
    raise exception using errcode = '22023', message = 'El vale no contiene bienes';
  end if;

  insert into inventario.vales_entregas_correo (
    vale_id, clave_idempotencia, solicitado_por, estado
  ) values (
    p_vale_id, p_clave_idempotencia, p_solicitado_por, 'reservado'
  ) returning * into v_intento;

  return jsonb_build_object('intento_id', v_intento.id, 'estado', v_intento.estado);
end;
$$;

create function public.inventario_confirmar_proveedor_entrega_vale_interna(p_intento_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update inventario.vales_entregas_correo
  set estado = 'confirmado_proveedor', error = null
  where id = p_intento_id and estado = 'reservado';

  if not found then
    raise exception using errcode = 'P0001', message = 'El intento de envío ya no está activo';
  end if;
end;
$$;

create function public.inventario_finalizar_entrega_vale_interna(p_intento_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intento inventario.vales_entregas_correo%rowtype;
  v_vale inventario.vales_traslado%rowtype;
  v_fecha date := timezone('America/Guatemala', statement_timestamp())::date;
begin
  select * into v_intento
  from inventario.vales_entregas_correo
  where id = p_intento_id
  for update;

  if v_intento.id is null then
    raise exception using errcode = 'P0002', message = 'Intento de envío no encontrado';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = v_intento.vale_id
  for update;

  if v_intento.estado = 'enviado' then
    return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado);
  end if;

  if v_intento.estado <> 'confirmado_proveedor' then
    raise exception using errcode = 'P0001', message = 'El proveedor aún no confirmó el envío';
  end if;

  if v_vale.estado = 'trasladado' then
    update inventario.vales_entregas_correo
    set estado = 'enviado', enviado_at = statement_timestamp(), error = null
    where id = v_intento.id;
    return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado);
  end if;

  if v_vale.estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío';
  end if;

  perform bien.id
  from inventario.bienes as bien
  join inventario.vales_bienes as detalle on detalle.bien_id = bien.id
  where detalle.vale_id = v_vale.id
  order by bien.id
  for update of bien;

  if exists (
    select 1
    from inventario.vales_bienes as detalle
    join inventario.bienes as bien on bien.id = detalle.bien_id
    where detalle.vale_id = v_vale.id
      and (bien.responsable_id is distinct from v_vale.origen_responsable_id
        or bien.instalacion_id is distinct from v_vale.origen_instalacion_id)
  ) then
    raise exception using errcode = '40001', message = 'El origen de uno o más bienes cambió; actualice el borrador';
  end if;

  perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);
  update inventario.bienes as bien
  set responsable_id = v_vale.destino_responsable_id,
      instalacion_id = v_vale.destino_instalacion_id
  from inventario.vales_bienes as detalle
  where detalle.vale_id = v_vale.id and detalle.bien_id = bien.id;

  update inventario.vales_traslado
  set fecha_traslado = v_fecha, estado = 'trasladado'
  where id = v_vale.id;

  update inventario.vales_entregas_correo
  set estado = 'enviado', enviado_at = statement_timestamp(), error = null
  where id = v_intento.id;

  return jsonb_build_object('id', v_vale.id, 'estado', 'trasladado', 'fecha_traslado', v_fecha);
end;
$$;

create function public.inventario_fallar_entrega_vale_interna(p_intento_id uuid, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update inventario.vales_entregas_correo
  set estado = 'fallido',
      error = nullif(left(btrim(coalesce(p_error, '')), 500), '')
  where id = p_intento_id and estado = 'reservado';
end;
$$;

revoke all on function public.inventario_reservar_entrega_vale(uuid, uuid), public.inventario_finalizar_entrega_vale(uuid), public.inventario_fallar_entrega_vale(uuid, text) from public, anon, authenticated;
revoke all on function public.inventario_reservar_entrega_vale_interna(uuid, uuid, uuid), public.inventario_confirmar_proveedor_entrega_vale_interna(uuid), public.inventario_finalizar_entrega_vale_interna(uuid), public.inventario_fallar_entrega_vale_interna(uuid, text) from public, anon, authenticated;
grant execute on function public.inventario_validar_envio_vale(uuid) to authenticated;
grant execute on function public.inventario_reservar_entrega_vale_interna(uuid, uuid, uuid), public.inventario_confirmar_proveedor_entrega_vale_interna(uuid), public.inventario_finalizar_entrega_vale_interna(uuid), public.inventario_fallar_entrega_vale_interna(uuid, text) to service_role;

commit;

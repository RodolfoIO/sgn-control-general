begin;

alter table inventario.vales_traslado
  add column anulada_at timestamptz,
  add column anulada_por uuid references auth.users(id) on delete restrict,
  add column anulacion_motivo text,
  drop constraint vales_fecha_segun_estado,
  add constraint vales_fecha_segun_estado check (
    (estado = 'borrador' and fecha_traslado is null)
    or estado = 'anulado'
    or (estado in ('trasladado', 'cerrado') and fecha_traslado is not null)
  ),
  add constraint vales_anulacion_auditoria_check check (
    (anulada_at is null and anulada_por is null and anulacion_motivo is null)
    or (
      anulada_at is not null
      and anulada_por is not null
      and anulacion_motivo is not null
      and char_length(btrim(anulacion_motivo)) between 1 and 2000
      and estado = 'anulado'
    )
  );

create or replace function inventario.proteger_vale_confirmado()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.estado is distinct from old.estado then
    if new.estado = 'anulado' and old.estado <> 'anulado' then
      if coalesce(current_setting('inventario.anulando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'eliminar')
      then
        raise exception using errcode = '42501', message = 'El vale solo puede anularse con el permiso correspondiente';
      end if;
    elsif old.estado = 'borrador' and new.estado = 'trasladado' then
      if coalesce(current_setting('inventario.confirmando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar')
      then
        raise exception using errcode = 'P0001', message = 'El vale solo puede confirmarse mediante la operación transaccional';
      end if;
    elsif old.estado = 'trasladado' and new.estado = 'cerrado' then
      if coalesce(current_setting('inventario.cerrando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar')
      then
        raise exception using errcode = 'P0001', message = 'El vale solo puede cerrarse mediante la operación documental';
      end if;
    else
      raise exception using errcode = 'P0001', message = 'La transición de estado del vale no está permitida';
    end if;
  end if;

  if (new.anulada_at, new.anulada_por, new.anulacion_motivo)
    is distinct from (old.anulada_at, old.anulada_por, old.anulacion_motivo)
  then
    if old.estado = 'anulado'
      or new.estado <> 'anulado'
      or coalesce(current_setting('inventario.anulando_vale', true), '') <> '1'
      or not inventario.tiene_permiso('vales de inventario', 'eliminar')
      or new.anulada_at is null
      or new.anulada_por is distinct from (select auth.uid())
      or nullif(btrim(new.anulacion_motivo), '') is null
      or char_length(new.anulacion_motivo) > 2000
    then
      raise exception using errcode = '42501', message = 'La auditoría de anulación requiere un usuario autorizado y un motivo';
    end if;
  end if;

  if old.estado <> 'borrador' and (
    new.anio,
    new.numero,
    new.correlativo,
    new.destino_responsable_id,
    new.destino_instalacion_id,
    new.fecha_traslado,
    new.creado_por,
    new.created_at
  ) is distinct from (
    old.anio,
    old.numero,
    old.correlativo,
    old.destino_responsable_id,
    old.destino_instalacion_id,
    old.fecha_traslado,
    old.creado_por,
    old.created_at
  ) then
    raise exception using errcode = 'P0001', message = 'El traslado confirmado es inmutable';
  end if;

  if old.estado = 'anulado' and new is distinct from old then
    raise exception using errcode = 'P0001', message = 'El vale está en un estado terminal';
  end if;

  return new;
end;
$$;

drop function public.inventario_anular_vale(uuid);

create function public.inventario_anular_vale(p_vale_id uuid, p_motivo text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
  v_fecha_anulacion timestamptz := statement_timestamp();
begin
  if not inventario.tiene_permiso('vales de inventario', 'eliminar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para anular vales';
  end if;

  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if nullif(btrim(p_motivo), '') is null or char_length(p_motivo) > 2000 then
    raise exception using errcode = '22023', message = 'El motivo de anulación es obligatorio y debe tener hasta 2000 caracteres';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_vale.estado = 'anulado' then
    raise exception using errcode = 'P0001', message = 'El vale ya está anulado';
  end if;

  perform pg_catalog.set_config('inventario.anulando_vale', '1', true);

  update inventario.vales_traslado
  set estado = 'anulado',
      anulada_at = v_fecha_anulacion,
      anulada_por = (select auth.uid()),
      anulacion_motivo = btrim(p_motivo)
  where id = p_vale_id;

  return jsonb_build_object(
    'id', p_vale_id,
    'correlativo', v_vale.correlativo,
    'estado', 'anulado',
    'anulada_at', v_fecha_anulacion,
    'anulada_por', (select auth.uid()),
    'anulacion_motivo', btrim(p_motivo)
  );
end;
$$;

revoke all on function public.inventario_anular_vale(uuid, text) from public, anon;
grant execute on function public.inventario_anular_vale(uuid, text) to authenticated;

create or replace view public.vw_inventario_vales
with (security_invoker = true)
as
select
  vale.id,
  vale.anio,
  vale.numero,
  vale.correlativo,
  vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  responsable_origen.puesto as origen_puesto,
  vale.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  responsable_destino.puesto as destino_puesto,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.fecha_traslado,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_inventario,
  vale.enlace_onedrive,
  vale.observaciones,
  vale.estado,
  vale.creado_por,
  count(detalle.bien_id)::integer as cantidad_bienes,
  vale.created_at,
  vale.updated_at,
  string_agg(bien.numero_inventario, ' ' order by bien.numero_inventario) as numeros_inventario,
  vale.anulada_at as anulado_at,
  vale.anulada_por as anulado_por,
  vale.anulacion_motivo,
  nullif(concat_ws(' ', anulador.nombres, anulador.apellidos), '') as anulador_nombre
from inventario.vales_traslado as vale
left join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
left join inventario.bienes as bien on bien.id = detalle.bien_id
left join public.vw_colaboradores as responsable_origen on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen on instalacion_origen.id = vale.origen_instalacion_id
left join public.vw_colaboradores as responsable_destino on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino on instalacion_destino.id = vale.destino_instalacion_id
left join public.vw_perfil as anulador on anulador.user_id = vale.anulada_por
where inventario.tiene_permiso('vales de inventario', 'ver')
group by
  vale.id,
  responsable_origen.nombres,
  responsable_origen.apellidos,
  responsable_origen.puesto,
  instalacion_origen.nombre_instalacion,
  responsable_destino.nombres,
  responsable_destino.apellidos,
  responsable_destino.puesto,
  instalacion_destino.nombre_instalacion,
  anulador.nombres,
  anulador.apellidos;

revoke all on public.vw_inventario_vales from anon;
grant select on public.vw_inventario_vales to authenticated;

commit;

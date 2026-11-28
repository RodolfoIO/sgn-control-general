begin;

-- Los hitos documentales ahora forman parte del ciclo de vida del vale.
alter table inventario.vales_traslado
  drop constraint vales_traslado_estado_check,
  drop constraint vales_fecha_segun_estado,
  add constraint vales_traslado_estado_check check (
    estado in (
      'borrador',
      'trasladado',
      'recibido_sgn',
      'entregado_inventarios',
      'cerrado',
      'anulado'
    )
  ),
  add constraint vales_fecha_segun_estado check (
    (estado = 'borrador' and fecha_traslado is null)
    or estado = 'anulado'
    or (
      estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado')
      and fecha_traslado is not null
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
        or not inventario.tiene_permiso('vales de inventario', 'eliminar') then
        raise exception using errcode = '42501', message = 'El vale solo puede anularse con el permiso correspondiente';
      end if;
    elsif old.estado = 'borrador' and new.estado = 'trasladado' then
      if coalesce(current_setting('inventario.confirmando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar') then
        raise exception using errcode = 'P0001', message = 'El vale solo puede confirmarse mediante la operación transaccional';
      end if;
    elsif old.estado = 'trasladado' and new.estado = 'recibido_sgn' then
      if coalesce(current_setting('inventario.documentando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar') then
        raise exception using errcode = 'P0001', message = 'La recepción física debe registrarse mediante la operación documental';
      end if;
    elsif old.estado = 'recibido_sgn' and new.estado = 'entregado_inventarios' then
      if coalesce(current_setting('inventario.documentando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar') then
        raise exception using errcode = 'P0001', message = 'La entrega a Inventarios debe registrarse mediante la operación documental';
      end if;
    elsif old.estado = 'entregado_inventarios' and new.estado = 'cerrado' then
      if coalesce(current_setting('inventario.cerrando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar') then
        raise exception using errcode = 'P0001', message = 'El vale solo puede cerrarse mediante la operación documental';
      end if;
    else
      raise exception using errcode = 'P0001', message = 'La transición de estado del vale no está permitida';
    end if;
  end if;

  if (new.anulada_at, new.anulada_por, new.anulacion_motivo)
    is distinct from (old.anulada_at, old.anulada_por, old.anulacion_motivo) then
    if old.estado = 'anulado'
      or new.estado <> 'anulado'
      or coalesce(current_setting('inventario.anulando_vale', true), '') <> '1'
      or not inventario.tiene_permiso('vales de inventario', 'eliminar')
      or new.anulada_at is null
      or new.anulada_por is distinct from (select auth.uid())
      or nullif(btrim(new.anulacion_motivo), '') is null
      or char_length(new.anulacion_motivo) > 2000 then
      raise exception using errcode = '42501', message = 'La auditoría de anulación requiere un usuario autorizado y un motivo';
    end if;
  end if;

  if old.estado <> 'borrador' and (
    new.anio, new.numero, new.correlativo, new.destino_responsable_id,
    new.destino_instalacion_id, new.fecha_traslado, new.creado_por, new.created_at
  ) is distinct from (
    old.anio, old.numero, old.correlativo, old.destino_responsable_id,
    old.destino_instalacion_id, old.fecha_traslado, old.creado_por, old.created_at
  ) then
    raise exception using errcode = 'P0001', message = 'El traslado confirmado es inmutable';
  end if;

  if old.estado = 'anulado' and new is distinct from old then
    raise exception using errcode = 'P0001', message = 'El vale está en un estado terminal';
  end if;

  return new;
end;
$$;

-- Conserva la semántica de los vales históricos ya documentados.
alter table inventario.vales_traslado disable trigger proteger_vale_confirmado;
update inventario.vales_traslado
set estado = case
  when fecha_entrega_inventario is not null then 'entregado_inventarios'
  when fecha_recepcion_fisica is not null then 'recibido_sgn'
  else estado
end
where estado = 'trasladado'
  and (fecha_recepcion_fisica is not null or fecha_entrega_inventario is not null);
alter table inventario.vales_traslado enable trigger proteger_vale_confirmado;

create or replace function public.inventario_actualizar_hito_vale(
  p_vale_id uuid,
  p_hito text,
  p_fecha date default null,
  p_enlace_onedrive text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
  v_enlace text := nullif(btrim(p_enlace_onedrive), '');
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para documentar vales';
  end if;

  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if p_hito = 'recepcion_fisica' then
    if v_vale.estado not in ('trasladado', 'recibido_sgn', 'entregado_inventarios') then
      raise exception using errcode = 'P0001', message = 'El vale no está disponible para registrar recepción física';
    end if;
    if p_fecha is null then raise exception using errcode = '22023', message = 'La fecha de recepción física es obligatoria'; end if;
    if p_fecha < v_vale.fecha_traslado then raise exception using errcode = '22023', message = 'La recepción física no puede ser anterior al traslado'; end if;
    if v_vale.fecha_entrega_inventario is not null and p_fecha > v_vale.fecha_entrega_inventario then raise exception using errcode = '22023', message = 'La recepción física no puede ser posterior a la entrega a Inventario'; end if;
    perform pg_catalog.set_config('inventario.documentando_vale', '1', true);
    update inventario.vales_traslado
    set fecha_recepcion_fisica = p_fecha,
        estado = case when v_vale.estado = 'trasladado' then 'recibido_sgn' else v_vale.estado end
    where id = p_vale_id;
  elsif p_hito = 'entrega_inventario' then
    if v_vale.estado not in ('recibido_sgn', 'entregado_inventarios') then
      raise exception using errcode = 'P0001', message = 'Primero registre la recepción física';
    end if;
    if p_fecha is null then raise exception using errcode = '22023', message = 'La fecha de entrega a Inventario es obligatoria'; end if;
    if p_fecha < v_vale.fecha_recepcion_fisica then raise exception using errcode = '22023', message = 'La entrega a Inventario no puede ser anterior a la recepción física'; end if;
    perform pg_catalog.set_config('inventario.documentando_vale', '1', true);
    update inventario.vales_traslado
    set fecha_entrega_inventario = p_fecha,
        estado = 'entregado_inventarios'
    where id = p_vale_id;
  elsif p_hito = 'enlace_documental' then
    if v_vale.estado <> 'entregado_inventarios' then
      raise exception using errcode = 'P0001', message = 'Primero registre recepción física y entrega a Inventario';
    end if;
    if v_enlace is null or not inventario.es_url_documental_valida(v_enlace) then
      raise exception using errcode = '22023', message = 'El enlace debe pertenecer a OneDrive o SharePoint y usar HTTPS';
    end if;
    update inventario.vales_traslado set enlace_onedrive = v_enlace where id = p_vale_id;
  else
    raise exception using errcode = '22023', message = 'El hito documental no es válido';
  end if;

  select * into v_vale from inventario.vales_traslado where id = p_vale_id;
  return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_recepcion_fisica', v_vale.fecha_recepcion_fisica, 'fecha_entrega_inventario', v_vale.fecha_entrega_inventario, 'enlace_onedrive', v_vale.enlace_onedrive);
end;
$$;

create or replace function public.inventario_cerrar_vale(p_vale_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para cerrar vales'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null or v_vale.estado <> 'entregado_inventarios' then raise exception using errcode = 'P0001', message = 'Solo se pueden cerrar vales entregados a Inventarios'; end if;
  if v_vale.fecha_traslado is null or v_vale.fecha_recepcion_fisica is null or v_vale.fecha_entrega_inventario is null or v_vale.enlace_onedrive is null or not inventario.es_url_documental_valida(v_vale.enlace_onedrive) then raise exception using errcode = '22023', message = 'El vale no tiene documentación completa'; end if;
  perform pg_catalog.set_config('inventario.cerrando_vale', '1', true);
  update inventario.vales_traslado set estado = 'cerrado' where id = p_vale_id;
  return jsonb_build_object('id', p_vale_id, 'estado', 'cerrado');
end;
$$;

create or replace view public.vw_inventario_bienes
with (security_invoker = true) as
select bien.id, bien.grupo_ingreso_id, bien.numero_inventario, bien.tipo_bien_id,
  tipo.nombre as tipo_bien, bien.descripcion, bien.serie, bien.valor, bien.operador_id,
  bien.responsable_id, concat_ws(' ', responsable.nombres, responsable.apellidos) as responsable,
  bien.instalacion_id, instalacion.nombre_instalacion as instalacion,
  bien.requisicion_clave, bien.requisicion_anio, bien.requisicion_numero_global,
  bien.requisicion_correlativo, bien.requisicion_accion,
  ultimo_traslado.fecha_traslado as ultima_fecha_traslado, bien.created_at, bien.updated_at,
  bien.marca, bien.modelo, bien.es_fungible, bien.metodo_compra,
  bien.vale_compra_anio, bien.vale_compra_numero, bien.vale_compra_accion
from inventario.bienes as bien
join inventario.tipos_bien as tipo on tipo.id = bien.tipo_bien_id
left join public.vw_colaboradores as responsable on responsable.id = bien.responsable_id
left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
left join lateral (
  select max(vale.fecha_traslado) as fecha_traslado
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  where detalle.bien_id = bien.id
    and vale.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado')
) as ultimo_traslado on true
where inventario.tiene_permiso('bienes inventariables', 'ver');

create or replace view public.vw_inventario_historial_traslados
with (security_invoker = true)
as
select detalle.vale_id, detalle.bien_id, bien.numero_inventario, vale.correlativo,
  vale.fecha_traslado, vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  vale.origen_instalacion_id, instalacion_origen.nombre_instalacion as origen_instalacion,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  vale.destino_instalacion_id, instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.estado, vale.created_at
from inventario.vales_bienes as detalle
join inventario.vales_traslado as vale on vale.id = detalle.vale_id
join inventario.bienes as bien on bien.id = detalle.bien_id
left join public.vw_colaboradores as responsable_origen on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen on instalacion_origen.id = vale.origen_instalacion_id
left join public.vw_colaboradores as responsable_destino on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino on instalacion_destino.id = vale.destino_instalacion_id
where vale.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado')
  and (inventario.tiene_permiso('bienes inventariables', 'ver') or inventario.tiene_permiso('vales de inventario', 'ver'));

create or replace function public.inventario_obtener_resumen()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then raise exception using errcode = '42501', message = 'No tiene permiso para consultar el resumen'; end if;
  return jsonb_build_object(
    'total_bienes', (select count(*) from inventario.bienes as bien where inventario.instalacion_en_alcance(bien.instalacion_id)),
    'valor_total', (select coalesce(sum(bien.valor), 0) from inventario.bienes as bien where inventario.instalacion_en_alcance(bien.instalacion_id)),
    'por_tipo', coalesce((select jsonb_agg(to_jsonb(resumen) order by resumen.tipo_bien) from (select tipo.id as tipo_bien_id, tipo.nombre as tipo_bien, count(bien.id)::integer as cantidad, coalesce(sum(bien.valor), 0) as valor from inventario.tipos_bien as tipo left join inventario.bienes as bien on bien.tipo_bien_id = tipo.id and inventario.instalacion_en_alcance(bien.instalacion_id) group by tipo.id, tipo.nombre) as resumen), '[]'::jsonb),
    'por_instalacion', coalesce((select jsonb_agg(to_jsonb(resumen) order by resumen.instalacion) from (select bien.instalacion_id, instalacion.nombre_instalacion as instalacion, count(bien.id)::integer as cantidad, coalesce(sum(bien.valor), 0) as valor from inventario.bienes as bien left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id where inventario.instalacion_en_alcance(bien.instalacion_id) group by bien.instalacion_id, instalacion.nombre_instalacion) as resumen), '[]'::jsonb),
    'ultimos_traslados', coalesce((select jsonb_agg(to_jsonb(reciente) order by reciente.fecha_traslado desc, reciente.correlativo desc) from (select vale.id, vale.correlativo, vale.fecha_traslado, concat_ws(' ', responsable.nombres, responsable.apellidos) as destino_responsable, instalacion.nombre_instalacion as destino_instalacion, count(detalle.bien_id)::integer as cantidad_bienes from inventario.vales_traslado as vale join inventario.vales_bienes as detalle on detalle.vale_id = vale.id left join public.vw_colaboradores as responsable on responsable.id = vale.destino_responsable_id left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.destino_instalacion_id where vale.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado') and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id) group by vale.id, responsable.nombres, responsable.apellidos, instalacion.nombre_instalacion order by vale.fecha_traslado desc, vale.correlativo desc limit 10) as reciente), '[]'::jsonb),
    'documentacion_pendiente', coalesce((select jsonb_agg(to_jsonb(pendiente) order by pendiente.fecha_traslado, pendiente.correlativo) from (select vale.id, vale.correlativo, vale.fecha_traslado, vale.fecha_recepcion_fisica, vale.fecha_entrega_inventario, vale.enlace_onedrive from inventario.vales_traslado as vale where vale.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios') and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id) and (vale.fecha_recepcion_fisica is null or vale.fecha_entrega_inventario is null or vale.enlace_onedrive is null)) as pendiente), '[]'::jsonb)
  );
end;
$$;

create or replace function public.inventario_anular_vale(p_vale_id uuid, p_motivo text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare v_vale inventario.vales_traslado%rowtype; v_fecha_anulacion timestamptz := statement_timestamp();
begin
  if not inventario.tiene_permiso('vales de inventario', 'eliminar') then raise exception using errcode = '42501', message = 'No tiene permiso para anular vales'; end if;
  if (select auth.uid()) is null then raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada'; end if;
  if nullif(btrim(p_motivo), '') is null or char_length(p_motivo) > 2000 then raise exception using errcode = '22023', message = 'El motivo de anulación es obligatorio y debe tener hasta 2000 caracteres'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if v_vale.estado = 'anulado' then raise exception using errcode = 'P0001', message = 'El vale ya está anulado'; end if;
  if v_vale.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado') then
    perform bien.id from inventario.bienes as bien join inventario.vales_bienes as detalle on detalle.bien_id = bien.id where detalle.vale_id = p_vale_id order by bien.id for update of bien;
    perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);
    update inventario.bienes as bien
    set responsable_id = coalesce(traslado_posterior.destino_responsable_id, v_vale.origen_responsable_id),
        instalacion_id = coalesce(traslado_posterior.destino_instalacion_id, v_vale.origen_instalacion_id)
    from inventario.vales_bienes as detalle
    left join lateral (
      select vale_posterior.destino_responsable_id, vale_posterior.destino_instalacion_id
      from inventario.vales_bienes as detalle_posterior
      join inventario.vales_traslado as vale_posterior on vale_posterior.id = detalle_posterior.vale_id
      where detalle_posterior.bien_id = detalle.bien_id and vale_posterior.id <> p_vale_id
        and vale_posterior.estado in ('trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado')
        and row(vale_posterior.fecha_traslado, vale_posterior.created_at) > row(v_vale.fecha_traslado, v_vale.created_at)
      order by vale_posterior.fecha_traslado desc, vale_posterior.created_at desc, vale_posterior.id desc limit 1
    ) as traslado_posterior on true
    where detalle.vale_id = p_vale_id and detalle.bien_id = bien.id;
  end if;
  perform pg_catalog.set_config('inventario.anulando_vale', '1', true);
  update inventario.vales_traslado set estado = 'anulado', anulada_at = v_fecha_anulacion, anulada_por = (select auth.uid()), anulacion_motivo = btrim(p_motivo) where id = p_vale_id;
  return jsonb_build_object('id', p_vale_id, 'correlativo', v_vale.correlativo, 'estado', 'anulado', 'anulada_at', v_fecha_anulacion, 'anulada_por', (select auth.uid()), 'anulacion_motivo', btrim(p_motivo));
end;
$$;

revoke all on function public.inventario_anular_vale(uuid, text) from public, anon;
grant execute on function public.inventario_anular_vale(uuid, text) to authenticated;

commit;

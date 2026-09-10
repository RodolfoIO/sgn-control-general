-- Normaliza los vales: la cabecera conserva emisor, receptor e hitos
-- documentales; la relación vale-bien solamente conserva sus dos claves.

begin;

lock table inventario.vales_traslado, inventario.vales_bienes in share row exclusive mode;

do $$
begin
  if exists (
    select 1
    from inventario.vales_traslado as vale
    where vale.origen_responsable_id is null
      or vale.origen_instalacion_id is null
      or vale.origen_responsable_id = vale.destino_responsable_id
  ) then
    raise exception using
      errcode = '23514',
      message = 'No se puede normalizar: existen vales sin emisor válido o con emisor y receptor iguales';
  end if;

  if exists (
    select 1
    from inventario.vales_bienes as detalle
    join inventario.vales_traslado as vale on vale.id = detalle.vale_id
    where (detalle.origen_responsable_id, detalle.origen_instalacion_id)
      is distinct from (vale.origen_responsable_id, vale.origen_instalacion_id)
  ) then
    raise exception using
      errcode = '23514',
      message = 'No se puede normalizar: existen bienes cuyo origen no coincide con la cabecera del vale';
  end if;
end;
$$;

alter table inventario.vales_traslado
  rename column fecha_entrega_compras to fecha_entrega_inventario;

alter view public.vw_inventario_vales
  rename column fecha_entrega_compras to fecha_entrega_inventario;

drop function public.inventario_actualizar_documentacion_vale(uuid, date, date, date, text);

create function public.inventario_actualizar_documentacion_vale(
  p_vale_id uuid,
  p_fecha_envio_digital date,
  p_fecha_recepcion_fisica date,
  p_fecha_entrega_inventario date,
  p_enlace_onedrive text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para documentar vales';
  end if;

  if nullif(btrim(p_enlace_onedrive), '') is not null
    and not inventario.es_url_documental_valida(p_enlace_onedrive)
  then
    raise exception using errcode = '22023', message = 'El enlace debe pertenecer a OneDrive o SharePoint y usar HTTPS';
  end if;

  update inventario.vales_traslado
  set
    fecha_envio_digital = p_fecha_envio_digital,
    fecha_recepcion_fisica = p_fecha_recepcion_fisica,
    fecha_entrega_inventario = p_fecha_entrega_inventario,
    enlace_onedrive = nullif(btrim(p_enlace_onedrive), '')
  where id = p_vale_id
    and estado = 'trasladado'
  returning * into v_vale;

  if v_vale.id is null then
    raise exception using errcode = 'P0001', message = 'Solo se documentan vales trasladados';
  end if;

  return jsonb_build_object(
    'id', v_vale.id,
    'estado', v_vale.estado,
    'fecha_envio_digital', v_vale.fecha_envio_digital,
    'fecha_recepcion_fisica', v_vale.fecha_recepcion_fisica,
    'fecha_entrega_inventario', v_vale.fecha_entrega_inventario,
    'enlace_onedrive', v_vale.enlace_onedrive
  );
end;
$$;

revoke execute on function public.inventario_actualizar_documentacion_vale(uuid, date, date, date, text) from public, anon;
grant execute on function public.inventario_actualizar_documentacion_vale(uuid, date, date, date, text) to authenticated;

create or replace function public.inventario_cerrar_vale(p_vale_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para cerrar vales';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null or v_vale.estado <> 'trasladado' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden cerrar vales trasladados';
  end if;

  if v_vale.fecha_envio_digital is null
    or v_vale.fecha_recepcion_fisica is null
    or v_vale.fecha_entrega_inventario is null
    or v_vale.enlace_onedrive is null
    or not inventario.es_url_documental_valida(v_vale.enlace_onedrive)
  then
    raise exception using errcode = '22023', message = 'El vale no tiene documentación completa';
  end if;

  perform pg_catalog.set_config('inventario.cerrando_vale', '1', true);

  update inventario.vales_traslado set estado = 'cerrado' where id = p_vale_id;

  return jsonb_build_object('id', p_vale_id, 'estado', 'cerrado');
end;
$$;

create or replace view public.vw_inventario_vales
with (security_invoker = true)
as
select
  vale.id,
  vale.anio,
  vale.numero,
  vale.correlativo,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.fecha_traslado,
  vale.fecha_envio_digital,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_inventario,
  vale.enlace_onedrive,
  vale.estado,
  vale.creado_por,
  count(detalle.bien_id)::integer as cantidad_bienes,
  vale.created_at,
  vale.updated_at,
  vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  vale.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion
from inventario.vales_traslado as vale
left join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
left join public.vw_colaboradores as responsable_destino
  on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino
  on instalacion_destino.id = vale.destino_instalacion_id
left join public.vw_colaboradores as responsable_origen
  on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen
  on instalacion_origen.id = vale.origen_instalacion_id
where inventario.tiene_permiso('vales de inventario', 'ver')
group by
  vale.id,
  responsable_destino.nombres,
  responsable_destino.apellidos,
  instalacion_destino.nombre_instalacion,
  responsable_origen.nombres,
  responsable_origen.apellidos,
  instalacion_origen.nombre_instalacion;

create or replace view public.vw_inventario_historial_traslados
with (security_invoker = true)
as
select
  detalle.vale_id,
  detalle.bien_id,
  bien.numero_inventario,
  vale.correlativo,
  vale.fecha_traslado,
  vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  vale.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.estado,
  vale.created_at
from inventario.vales_bienes as detalle
join inventario.vales_traslado as vale on vale.id = detalle.vale_id
join inventario.bienes as bien on bien.id = detalle.bien_id
left join public.vw_colaboradores as responsable_origen
  on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen
  on instalacion_origen.id = vale.origen_instalacion_id
left join public.vw_colaboradores as responsable_destino
  on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino
  on instalacion_destino.id = vale.destino_instalacion_id
where vale.estado in ('trasladado', 'cerrado')
  and (
    inventario.tiene_permiso('bienes inventariables', 'ver')
    or inventario.tiene_permiso('vales de inventario', 'ver')
  );

create or replace function public.inventario_crear_vale(
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_anio integer := extract(year from timezone('America/Guatemala', statement_timestamp()))::integer;
  v_numero integer;
  v_correlativo text;
  v_vale_id uuid;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear vales';
  end if;

  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id
  then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El vale debe contener al menos un bien';
  end if;

  if exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '23505', message = 'Un bien no puede repetirse dentro del vale';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '22023', message = 'Emisor, receptor o instalación no están activos';
  end if;

  if (
    select count(*)
    from inventario.bienes as bien
    where bien.id = any(p_bienes)
      and bien.responsable_id = p_origen_responsable_id
      and bien.instalacion_id = p_origen_instalacion_id
  ) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  insert into inventario.correlativos_vale as contador (anio, ultimo_numero)
  values (v_anio, 1)
  on conflict (anio) do update
  set ultimo_numero = contador.ultimo_numero + 1
  returning ultimo_numero into v_numero;

  v_correlativo := format('SGN-%s-%s', lpad(v_numero::text, 3, '0'), v_anio);

  insert into inventario.vales_traslado (
    anio,
    numero,
    correlativo,
    origen_responsable_id,
    origen_instalacion_id,
    destino_responsable_id,
    destino_instalacion_id,
    creado_por
  )
  values (
    v_anio,
    v_numero,
    v_correlativo,
    p_origen_responsable_id,
    p_origen_instalacion_id,
    p_destino_responsable_id,
    p_destino_instalacion_id,
    auth.uid()
  )
  returning id into v_vale_id;

  insert into inventario.vales_bienes (vale_id, bien_id)
  select v_vale_id, bien.id
  from inventario.bienes as bien
  where bien.id = any(p_bienes);

  return jsonb_build_object(
    'id', v_vale_id,
    'correlativo', v_correlativo,
    'estado', 'borrador'
  );
end;
$$;

create or replace function public.inventario_editar_vale(
  p_vale_id uuid,
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_estado text;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar vales';
  end if;

  select estado into v_estado
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_estado is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden editar vales en borrador';
  end if;

  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id
  then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '22023', message = 'El vale requiere bienes únicos';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '22023', message = 'Emisor, receptor o instalación no están activos';
  end if;

  if (
    select count(*)
    from inventario.bienes as bien
    where bien.id = any(p_bienes)
      and bien.responsable_id = p_origen_responsable_id
      and bien.instalacion_id = p_origen_instalacion_id
  ) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  update inventario.vales_traslado
  set
    origen_responsable_id = p_origen_responsable_id,
    origen_instalacion_id = p_origen_instalacion_id,
    destino_responsable_id = p_destino_responsable_id,
    destino_instalacion_id = p_destino_instalacion_id
  where id = p_vale_id;

  delete from inventario.vales_bienes where vale_id = p_vale_id;

  insert into inventario.vales_bienes (vale_id, bien_id)
  select p_vale_id, bien.id
  from inventario.bienes as bien
  where bien.id = any(p_bienes);

  return jsonb_build_object('id', p_vale_id, 'estado', 'borrador');
end;
$$;

create or replace function public.inventario_confirmar_vale(
  p_vale_id uuid,
  p_fecha_traslado date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para confirmar vales';
  end if;

  if p_fecha_traslado is null then
    raise exception using errcode = '22023', message = 'La fecha de traslado es obligatoria';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_vale.estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden confirmar vales en borrador';
  end if;

  if not exists (select 1 from inventario.vales_bienes where vale_id = p_vale_id) then
    raise exception using errcode = '22023', message = 'El vale no contiene bienes';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = v_vale.origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = v_vale.destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = v_vale.origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = v_vale.destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '40001', message = 'El emisor, receptor o instalación del vale ya no están activos';
  end if;

  perform bien.id
  from inventario.bienes as bien
  join inventario.vales_bienes as detalle on detalle.bien_id = bien.id
  where detalle.vale_id = p_vale_id
  order by bien.id
  for update of bien;

  if exists (
    select 1
    from inventario.vales_bienes as detalle
    join inventario.bienes as bien on bien.id = detalle.bien_id
    where detalle.vale_id = p_vale_id
      and (
        bien.responsable_id is distinct from v_vale.origen_responsable_id
        or bien.instalacion_id is distinct from v_vale.origen_instalacion_id
      )
  ) then
    raise exception using errcode = '40001', message = 'El origen de uno o más bienes cambió; actualice el borrador';
  end if;

  perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);

  update inventario.bienes as bien
  set
    responsable_id = v_vale.destino_responsable_id,
    instalacion_id = v_vale.destino_instalacion_id
  from inventario.vales_bienes as detalle
  where detalle.vale_id = p_vale_id
    and detalle.bien_id = bien.id;

  update inventario.vales_traslado
  set
    fecha_traslado = p_fecha_traslado,
    estado = 'trasladado'
  where id = p_vale_id;

  return jsonb_build_object(
    'id', p_vale_id,
    'estado', 'trasladado',
    'fecha_traslado', p_fecha_traslado
  );
end;
$$;

create or replace function public.inventario_obtener_vale(p_vale_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_vale jsonb;
begin
  if not inventario.tiene_permiso('vales de inventario', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar vales';
  end if;

  select to_jsonb(vale) into v_vale
  from public.vw_inventario_vales as vale
  where vale.id = p_vale_id;

  if v_vale is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  return jsonb_build_object(
    'vale', v_vale,
    'bienes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bien_id', detalle.bien_id,
          'numero_inventario', bien.numero_inventario,
          'descripcion', bien.descripcion,
          'origen_responsable_id', vale.origen_responsable_id,
          'origen_responsable', concat_ws(' ', responsable.nombres, responsable.apellidos),
          'origen_instalacion_id', vale.origen_instalacion_id,
          'origen_instalacion', instalacion.nombre_instalacion
        ) order by bien.numero_inventario
      )
      from inventario.vales_bienes as detalle
      join inventario.vales_traslado as vale on vale.id = detalle.vale_id
      join inventario.bienes as bien on bien.id = detalle.bien_id
      left join public.vw_colaboradores as responsable on responsable.id = vale.origen_responsable_id
      left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.origen_instalacion_id
      where detalle.vale_id = p_vale_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.inventario_obtener_resumen()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar el resumen';
  end if;

  return jsonb_build_object(
    'total_bienes', (select count(*) from inventario.bienes),
    'valor_total', (select coalesce(sum(valor), 0) from inventario.bienes),
    'por_tipo', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.tipo_bien)
      from (
        select
          tipo.id as tipo_bien_id,
          tipo.nombre as tipo_bien,
          count(bien.id)::integer as cantidad,
          coalesce(sum(bien.valor), 0) as valor
        from inventario.tipos_bien as tipo
        left join inventario.bienes as bien on bien.tipo_bien_id = tipo.id
        group by tipo.id, tipo.nombre
      ) as resumen
    ), '[]'::jsonb),
    'por_instalacion', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.instalacion)
      from (
        select
          bien.instalacion_id,
          instalacion.nombre_instalacion as instalacion,
          count(bien.id)::integer as cantidad,
          coalesce(sum(bien.valor), 0) as valor
        from inventario.bienes as bien
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
        group by bien.instalacion_id, instalacion.nombre_instalacion
      ) as resumen
    ), '[]'::jsonb),
    'ultimos_traslados', coalesce((
      select jsonb_agg(to_jsonb(reciente) order by reciente.fecha_traslado desc, reciente.correlativo desc)
      from (
        select
          vale.id,
          vale.correlativo,
          vale.fecha_traslado,
          concat_ws(' ', responsable.nombres, responsable.apellidos) as destino_responsable,
          instalacion.nombre_instalacion as destino_instalacion,
          count(detalle.bien_id)::integer as cantidad_bienes
        from inventario.vales_traslado as vale
        join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
        left join public.vw_colaboradores as responsable on responsable.id = vale.destino_responsable_id
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.destino_instalacion_id
        where vale.estado in ('trasladado', 'cerrado')
        group by vale.id, responsable.nombres, responsable.apellidos, instalacion.nombre_instalacion
        order by vale.fecha_traslado desc, vale.correlativo desc
        limit 10
      ) as reciente
    ), '[]'::jsonb),
    'documentacion_pendiente', coalesce((
      select jsonb_agg(to_jsonb(pendiente) order by pendiente.fecha_traslado, pendiente.correlativo)
      from (
        select
          vale.id,
          vale.correlativo,
          vale.fecha_traslado,
          vale.fecha_envio_digital,
          vale.fecha_recepcion_fisica,
          vale.fecha_entrega_inventario,
          vale.enlace_onedrive
        from inventario.vales_traslado as vale
        where vale.estado = 'trasladado'
          and (
            vale.fecha_envio_digital is null
            or vale.fecha_recepcion_fisica is null
            or vale.fecha_entrega_inventario is null
            or vale.enlace_onedrive is null
          )
      ) as pendiente
    ), '[]'::jsonb)
  );
end;
$$;

alter table inventario.vales_bienes
  drop column origen_responsable_id,
  drop column origen_instalacion_id,
  drop column created_at;

commit;

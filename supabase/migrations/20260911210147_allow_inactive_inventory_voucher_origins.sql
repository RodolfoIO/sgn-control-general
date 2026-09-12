-- El origen es histórico: puede corresponder a un colaborador o instalación
-- que ya fue desactivada. Solo el receptor debe seguir activo.
create or replace function public.inventario_crear_vale(
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[],
  p_observaciones text default null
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
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El vale debe contener al menos un bien';
  end if;
  if exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '23505', message = 'Un bien no puede repetirse dentro del vale';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo) then
    raise exception using errcode = '22023', message = 'El emisor o su instalación no existen, o el receptor está inactivo';
  end if;
  if not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'La instalación de destino no existe';
  end if;
  if (select count(*) from inventario.bienes as bien where bien.id = any(p_bienes)
    and bien.responsable_id = p_origen_responsable_id and bien.instalacion_id = p_origen_instalacion_id) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  insert into inventario.correlativos_vale as contador (anio, ultimo_numero) values (v_anio, 1)
  on conflict (anio) do update set ultimo_numero = contador.ultimo_numero + 1
  returning ultimo_numero into v_numero;
  v_correlativo := format('SGN-%s-%s', lpad(v_numero::text, 3, '0'), v_anio);
  insert into inventario.vales_traslado (
    anio, numero, correlativo, origen_responsable_id, origen_instalacion_id,
    destino_responsable_id, destino_instalacion_id, observaciones, creado_por
  ) values (
    v_anio, v_numero, v_correlativo, p_origen_responsable_id, p_origen_instalacion_id,
    p_destino_responsable_id, p_destino_instalacion_id, nullif(btrim(p_observaciones), ''), auth.uid()
  ) returning id into v_vale_id;
  insert into inventario.vales_bienes (vale_id, bien_id)
  select v_vale_id, bien.id from inventario.bienes as bien where bien.id = any(p_bienes);
  return jsonb_build_object('id', v_vale_id, 'correlativo', v_correlativo, 'estado', 'borrador');
end;
$$;

create or replace function public.inventario_editar_vale(
  p_vale_id uuid,
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[],
  p_observaciones text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare v_estado text;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar vales';
  end if;
  select estado into v_estado from inventario.vales_traslado where id = p_vale_id for update;
  if v_estado is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if v_estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'Solo se pueden editar vales en borrador'; end if;
  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '22023', message = 'El vale requiere bienes únicos';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo) then
    raise exception using errcode = '22023', message = 'El emisor o su instalación no existen, o el receptor está inactivo';
  end if;
  if not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'La instalación de destino no existe';
  end if;
  if (select count(*) from inventario.bienes as bien where bien.id = any(p_bienes)
    and bien.responsable_id = p_origen_responsable_id and bien.instalacion_id = p_origen_instalacion_id) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;
  update inventario.vales_traslado set
    origen_responsable_id = p_origen_responsable_id,
    origen_instalacion_id = p_origen_instalacion_id,
    destino_responsable_id = p_destino_responsable_id,
    destino_instalacion_id = p_destino_instalacion_id,
    observaciones = nullif(btrim(p_observaciones), '')
  where id = p_vale_id;
  delete from inventario.vales_bienes where vale_id = p_vale_id;
  insert into inventario.vales_bienes (vale_id, bien_id)
  select p_vale_id, bien.id from inventario.bienes as bien where bien.id = any(p_bienes);
  return jsonb_build_object('id', p_vale_id, 'estado', 'borrador');
end;
$$;

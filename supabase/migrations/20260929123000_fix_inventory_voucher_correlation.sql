begin;

-- Sincroniza contadores que pudieron quedar atrasados por cargas manuales,
-- restauraciones o migraciones de vales existentes.
insert into inventario.correlativos_vale as contador (anio, ultimo_numero)
select vale.anio, max(vale.numero)
from inventario.vales_traslado as vale
group by vale.anio
on conflict (anio) do update
set ultimo_numero = greatest(contador.ultimo_numero, excluded.ultimo_numero),
    updated_at = statement_timestamp();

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
security definer
set search_path = ''
as $$
declare
  v_anio integer := extract(year from timezone('America/Guatemala', statement_timestamp()))::integer;
  v_numero integer;
  v_correlativo text;
  v_vale_id uuid;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear vales';
  end if;
  if not inventario.vale_en_alcance(p_origen_instalacion_id, p_destino_instalacion_id) then
    raise exception using errcode = '42501', message = 'Las instalaciones del vale están fuera de su alcance';
  end if;
  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '23505', message = 'El vale debe contener bienes únicos';
  end if;
  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'El emisor, receptor o instalación no existen o están inactivos';
  end if;
  if (select count(*) from inventario.bienes as bien where bien.id = any(p_bienes)
    and bien.responsable_id = p_origen_responsable_id and bien.instalacion_id = p_origen_instalacion_id) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  -- Serializa la asignación por año. Además del contador, toma como base el
  -- mayor vale real para recuperarse automáticamente de cualquier desfase.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('inventario.vales_traslado.correlativo'),
    v_anio
  );

  select greatest(
    coalesce((
      select contador.ultimo_numero
      from inventario.correlativos_vale as contador
      where contador.anio = v_anio
    ), 0),
    coalesce((
      select max(vale.numero)
      from inventario.vales_traslado as vale
      where vale.anio = v_anio
    ), 0)
  ) + 1
  into v_numero;

  insert into inventario.correlativos_vale as contador (anio, ultimo_numero)
  values (v_anio, v_numero)
  on conflict (anio) do update
  set ultimo_numero = excluded.ultimo_numero,
      updated_at = statement_timestamp();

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

revoke all on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[], text) from public, anon;
grant execute on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[], text) to authenticated;

notify pgrst, 'reload schema';

commit;

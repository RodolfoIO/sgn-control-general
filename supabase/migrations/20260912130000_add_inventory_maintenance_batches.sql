begin;

create or replace function public.inventario_obtener_tipos_bien_mantenimiento(
  p_instalacion_id uuid
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not inventario.tiene_permiso('mantenimientos de bienes', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para registrar mantenimientos';
  end if;
  if p_instalacion_id is null or not inventario.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'La instalación está fuera de su alcance';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object('id', tipo.id, 'nombre', tipo.nombre) order by tipo.nombre)
    from inventario.tipos_bien as tipo
    where exists (
      select 1
      from inventario.bienes as bien
      where bien.tipo_bien_id = tipo.id
        and bien.instalacion_id = p_instalacion_id
        and inventario.instalacion_en_alcance(bien.instalacion_id)
    )
  ), '[]'::jsonb);
end;
$$;

create or replace function public.inventario_guardar_mantenimientos_lote(
  p_bienes uuid[],
  p_instalacion_id uuid,
  p_tipo_bien_id uuid,
  p_tipo text,
  p_fecha_realizada date,
  p_descripcion text,
  p_proveedor_taller text,
  p_costo numeric default null,
  p_observaciones text default null,
  p_evidencia_url text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cantidad integer;
  v_centavos bigint;
  v_costo_base numeric(14, 2);
  v_residuo bigint;
begin
  if auth.uid() is null or not inventario.tiene_permiso('mantenimientos de bienes', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para registrar mantenimientos';
  end if;
  if p_instalacion_id is null or p_tipo_bien_id is null
    or not inventario.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'La instalación o tipo de bien están fuera de su alcance';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '22023', message = 'Seleccione uno o más bienes distintos';
  end if;
  if p_tipo not in ('mantenimiento', 'reparacion')
    or p_fecha_realizada is null
    or p_fecha_realizada > inventario.fecha_local()
    or nullif(btrim(p_descripcion), '') is null
    or nullif(btrim(p_proveedor_taller), '') is null
    or (p_costo is not null and (p_costo < 0 or scale(p_costo) > 2))
    or (nullif(btrim(p_evidencia_url), '') is not null and not inventario.es_url_documental_valida(p_evidencia_url)) then
    raise exception using errcode = '22023', message = 'Los datos del mantenimiento son inválidos';
  end if;

  select count(*) into v_cantidad
  from inventario.bienes as bien
  where bien.id = any(p_bienes)
    and bien.instalacion_id = p_instalacion_id
    and bien.tipo_bien_id = p_tipo_bien_id
    and inventario.instalacion_en_alcance(bien.instalacion_id);
  if v_cantidad <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer a la instalación y tipo seleccionados';
  end if;

  if p_costo is not null then
    v_centavos := round(p_costo * 100)::bigint;
    v_costo_base := (v_centavos / v_cantidad)::numeric / 100;
    v_residuo := mod(v_centavos, v_cantidad);
  end if;

  insert into inventario.mantenimientos_bien (
    bien_id, tipo, fecha_realizada, descripcion, proveedor_taller, costo,
    observaciones, evidencia_url, creado_por
  )
  select
    seleccion.bien_id,
    p_tipo,
    p_fecha_realizada,
    btrim(p_descripcion),
    btrim(p_proveedor_taller),
    case when p_costo is null then null
      when seleccion.orden = v_cantidad then v_costo_base + (v_residuo::numeric / 100)
      else v_costo_base end,
    nullif(btrim(p_observaciones), ''),
    nullif(btrim(p_evidencia_url), ''),
    auth.uid()
  from (
    select bien.id as bien_id, row_number() over (order by bien.id) as orden
    from inventario.bienes as bien
    where bien.id = any(p_bienes)
  ) as seleccion;

  return jsonb_build_object('cantidad', v_cantidad);
end;
$$;

revoke all on function public.inventario_obtener_tipos_bien_mantenimiento(uuid), public.inventario_guardar_mantenimientos_lote(uuid[], uuid, uuid, text, date, text, text, numeric, text, text) from public, anon;
grant execute on function public.inventario_obtener_tipos_bien_mantenimiento(uuid), public.inventario_guardar_mantenimientos_lote(uuid[], uuid, uuid, text, date, text, text, numeric, text, text) to authenticated;

commit;

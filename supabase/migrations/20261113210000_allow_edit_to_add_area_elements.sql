begin;

create or replace function public.areas_elemento_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_area_id uuid := nullif(coalesce(p_datos ->> 'area_id', ''), '')::uuid;
  v_tipo_elemento_id uuid := nullif(coalesce(p_datos ->> 'tipo_elemento_id', ''), '')::uuid;
  v_cantidad integer;
  v_potencia numeric(12, 2);
  v_largo numeric(10, 2);
  v_ancho numeric(10, 2);
  v_notas text;
  v_codigo_insumo text;
  v_codigo_presentacion text;
  v_categoria text;
  v_actual infraestructura.area_elementos%rowtype;
  v_tipo_anterior uuid;
  v_guardado jsonb;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos del elemento son obligatorios.';
  end if;

  if not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'Agregar o editar elementos requiere permiso de edición.';
  end if;

  if v_id is not null then
    select * into v_actual
    from infraestructura.area_elementos as elemento
    where elemento.id = v_id
    for update;

    if not found then
      raise exception using errcode = 'P0002', message = 'El elemento no existe.';
    end if;
    v_area_id := v_actual.area_id;
    v_tipo_anterior := v_actual.tipo_elemento_id;
  end if;

  if v_area_id is null or not exists (
    select 1
    from infraestructura.areas_instalacion as area
    where area.id = v_area_id and area.es_activo
  ) then
    raise exception using errcode = '23514', message = 'El área debe existir y estar activa para editar sus elementos.';
  end if;
  if v_tipo_elemento_id is null or not exists (
    select 1 from infraestructura.tipos_elemento as tipo where tipo.id = v_tipo_elemento_id
  ) then
    raise exception using errcode = '22023', message = 'El tipo de elemento seleccionado no existe.';
  end if;
  if (v_id is null or v_tipo_elemento_id is distinct from v_tipo_anterior) and not exists (
    select 1
    from infraestructura.tipos_elemento as tipo
    where tipo.id = v_tipo_elemento_id and tipo.es_activo
  ) then
    raise exception using errcode = '22023', message = 'El tipo de elemento seleccionado está inactivo.';
  end if;

  select categoria.codigo into v_categoria
  from infraestructura.tipos_elemento as tipo
  join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
  join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
  where tipo.id = v_tipo_elemento_id;

  v_cantidad := coalesce(nullif(coalesce(p_datos ->> 'cantidad', ''), '')::integer, 0);
  v_potencia := nullif(coalesce(p_datos ->> 'potencia_watts', ''), '')::numeric(12, 2);
  v_largo := nullif(coalesce(p_datos ->> 'largo_m', ''), '')::numeric(10, 2);
  v_ancho := nullif(coalesce(p_datos ->> 'ancho_m', ''), '')::numeric(10, 2);
  v_notas := nullif(btrim(coalesce(p_datos ->> 'notas', '')), '');
  v_codigo_insumo := nullif(btrim(coalesce(p_datos ->> 'codigo_insumo', '')), '');
  v_codigo_presentacion := nullif(btrim(coalesce(p_datos ->> 'codigo_presentacion', '')), '');

  if v_cantidad <= 0 then
    raise exception using errcode = '22023', message = 'La cantidad debe ser mayor que cero.';
  end if;
  if v_potencia is not null and v_potencia <= 0 then
    raise exception using errcode = '22023', message = 'La potencia debe ser mayor que cero.';
  end if;
  if v_largo is not null and v_largo <= 0 then
    raise exception using errcode = '22023', message = 'El largo debe ser mayor que cero.';
  end if;
  if v_ancho is not null and v_ancho <= 0 then
    raise exception using errcode = '22023', message = 'El ancho debe ser mayor que cero.';
  end if;
  if length(coalesce(v_notas, '')) > 2000 then
    raise exception using errcode = '22023', message = 'Las notas no pueden exceder 2000 caracteres.';
  end if;
  if length(coalesce(v_codigo_insumo, '')) > 80 or length(coalesce(v_codigo_presentacion, '')) > 80 then
    raise exception using errcode = '22023', message = 'Los códigos no pueden exceder 80 caracteres.';
  end if;
  if v_categoria <> 'instalaciones_equipamiento'
    and (v_codigo_insumo is not null or v_codigo_presentacion is not null) then
    raise exception using errcode = '22023', message = 'Los códigos solo aplican a elementos de instalaciones y equipamiento.';
  end if;

  if v_id is null then
    insert into infraestructura.area_elementos (
      area_id,
      tipo_elemento_id,
      cantidad,
      potencia_watts,
      largo_m,
      ancho_m,
      notas,
      codigo_insumo,
      codigo_presentacion,
      es_activo
    ) values (
      v_area_id,
      v_tipo_elemento_id,
      v_cantidad,
      v_potencia,
      v_largo,
      v_ancho,
      v_notas,
      v_codigo_insumo,
      v_codigo_presentacion,
      true
    )
    returning id into v_id;
  else
    update infraestructura.area_elementos
    set
      tipo_elemento_id = v_tipo_elemento_id,
      cantidad = v_cantidad,
      potencia_watts = v_potencia,
      largo_m = v_largo,
      ancho_m = v_ancho,
      notas = v_notas,
      codigo_insumo = v_codigo_insumo,
      codigo_presentacion = v_codigo_presentacion
    where id = v_id;
  end if;

  select to_jsonb(elemento) into v_guardado
  from infraestructura.area_elementos as elemento
  where elemento.id = v_id;

  return v_guardado;
end;
$$;

comment on function public.areas_elemento_guardar is
  'Crea o edita elementos de áreas con permiso de edición; los cambios de estado requieren permiso de eliminación.';

notify pgrst, 'reload schema';

commit;

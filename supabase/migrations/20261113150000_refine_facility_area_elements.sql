begin;

alter table infraestructura.tipos_elemento
  add column if not exists aplicacion_arquitectonica text;

alter table infraestructura.area_elementos
  add column if not exists codigo_insumo text,
  add column if not exists codigo_presentacion text;

alter table infraestructura.tipos_elemento
  drop constraint if exists tipos_elemento_aplicacion_arquitectonica_check;

alter table infraestructura.tipos_elemento
  add constraint tipos_elemento_aplicacion_arquitectonica_check
  check (
    aplicacion_arquitectonica is null
    or aplicacion_arquitectonica in ('piso', 'pared', 'techo', 'otro')
  );

alter table infraestructura.area_elementos
  drop constraint if exists area_elementos_codigo_insumo_longitud_check,
  drop constraint if exists area_elementos_codigo_presentacion_longitud_check;

alter table infraestructura.area_elementos
  add constraint area_elementos_codigo_insumo_longitud_check
    check (codigo_insumo is null or length(codigo_insumo) <= 80),
  add constraint area_elementos_codigo_presentacion_longitud_check
    check (codigo_presentacion is null or length(codigo_presentacion) <= 80);

update infraestructura.tipos_elemento as tipo
set aplicacion_arquitectonica = case
  when subcategoria.codigo = 'pisos_pavimentos' then 'piso'
  when subcategoria.codigo in ('puertas_portones', 'ventanas', 'paredes_divisiones') then 'pared'
  when subcategoria.codigo = 'techos_cielos' then 'techo'
  when categoria.codigo = 'arquitectonicos' then 'otro'
  else null
end
from infraestructura.subcategorias_elemento as subcategoria
join infraestructura.categorias_elemento as categoria
  on categoria.id = subcategoria.categoria_id
where tipo.subcategoria_id = subcategoria.id;

create or replace function infraestructura_privado.validar_aplicacion_tipo_elemento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_categoria text;
begin
  select categoria.codigo into v_categoria
  from infraestructura.subcategorias_elemento as subcategoria
  join infraestructura.categorias_elemento as categoria
    on categoria.id = subcategoria.categoria_id
  where subcategoria.id = new.subcategoria_id;

  if v_categoria = 'arquitectonicos' then
    if new.aplicacion_arquitectonica is null
      or new.aplicacion_arquitectonica not in ('piso', 'pared', 'techo', 'otro') then
      raise exception using errcode = '23514', message = 'Los elementos arquitectónicos requieren una aplicación: piso, pared, techo u otro.';
    end if;
  elsif v_categoria = 'instalaciones_equipamiento' then
    new.aplicacion_arquitectonica := null;
  end if;

  return new;
end;
$$;

revoke all on function infraestructura_privado.validar_aplicacion_tipo_elemento() from public, anon, authenticated;

drop trigger if exists a00_tipos_elemento_validar_aplicacion on infraestructura.tipos_elemento;
create trigger a00_tipos_elemento_validar_aplicacion
before insert or update on infraestructura.tipos_elemento
for each row execute function infraestructura_privado.validar_aplicacion_tipo_elemento();

create or replace function infraestructura_privado.validar_codigos_area_elemento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_categoria text;
begin
  select categoria.codigo into v_categoria
  from infraestructura.tipos_elemento as tipo
  join infraestructura.subcategorias_elemento as subcategoria
    on subcategoria.id = tipo.subcategoria_id
  join infraestructura.categorias_elemento as categoria
    on categoria.id = subcategoria.categoria_id
  where tipo.id = new.tipo_elemento_id;

  if v_categoria <> 'instalaciones_equipamiento'
    and (new.codigo_insumo is not null or new.codigo_presentacion is not null) then
    raise exception using errcode = '23514', message = 'Los códigos de insumo y presentación solo aplican a elementos de instalaciones y equipamiento.';
  end if;

  return new;
end;
$$;

revoke all on function infraestructura_privado.validar_codigos_area_elemento() from public, anon, authenticated;

drop trigger if exists a00_area_elementos_validar_codigos on infraestructura.area_elementos;
create trigger a00_area_elementos_validar_codigos
before insert or update on infraestructura.area_elementos
for each row execute function infraestructura_privado.validar_codigos_area_elemento();

create or replace function public.areas_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not infraestructura_privado.tiene_permiso_areas('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar las áreas de instalaciones.';
  end if;

  return jsonb_build_object(
    'instalaciones', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', instalacion.id,
          'nombre', instalacion.nombre,
          'es_activo', coalesce(instalacion.es_activo, true),
          'region', region.nombre
        )
        order by coalesce(instalacion.es_activo, true) desc, instalacion.nombre
      )
      from infraestructura.instalaciones_deportivas as instalacion
      left join infraestructura.regiones as region on region.id = instalacion.region_id
    ), '[]'::jsonb),
    'deportes', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', deporte.id, 'nombre', deporte.nombre, 'es_activo', deporte.es_activo)
        order by deporte.orden, deporte.nombre
      )
      from eventos.deportes as deporte
    ), '[]'::jsonb),
    'tipos_area', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', tipo.id, 'nombre', tipo.nombre, 'es_activo', tipo.es_activo)
        order by tipo.es_activo desc, tipo.nombre
      )
      from infraestructura.tipos_area as tipo
    ), '[]'::jsonb),
    'categorias_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', categoria.id, 'codigo', categoria.codigo, 'nombre', categoria.nombre, 'orden', categoria.orden)
        order by categoria.orden
      )
      from infraestructura.categorias_elemento as categoria
    ), '[]'::jsonb),
    'subcategorias_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', subcategoria.id,
          'categoria_id', subcategoria.categoria_id,
          'codigo', subcategoria.codigo,
          'nombre', subcategoria.nombre,
          'orden', subcategoria.orden
        )
        order by subcategoria.orden, subcategoria.nombre
      )
      from infraestructura.subcategorias_elemento as subcategoria
    ), '[]'::jsonb),
    'tipos_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', tipo.id,
          'subcategoria_id', tipo.subcategoria_id,
          'categoria_id', subcategoria.categoria_id,
          'nombre', tipo.nombre,
          'es_activo', tipo.es_activo,
          'aplicacion_arquitectonica', tipo.aplicacion_arquitectonica
        )
        order by subcategoria.orden, tipo.nombre
      )
      from infraestructura.tipos_elemento as tipo
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
    ), '[]'::jsonb)
  );
end;
$$;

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

  if v_id is null then
    if not infraestructura_privado.tiene_permiso_areas('eliminar') then
      raise exception using errcode = '42501', message = 'Agregar elementos requiere permiso de eliminación.';
    end if;
  elsif not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para editar elementos.';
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

create or replace function public.areas_tipo_elemento_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_subcategoria_id uuid := nullif(coalesce(p_datos ->> 'subcategoria_id', ''), '')::uuid;
  v_nombre text;
  v_aplicacion text := nullif(btrim(coalesce(p_datos ->> 'aplicacion_arquitectonica', '')), '');
  v_categoria text;
  v_actual infraestructura.tipos_elemento%rowtype;
  v_guardado jsonb;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos del tipo de elemento son obligatorios.';
  end if;

  if v_id is null then
    if not infraestructura_privado.tiene_permiso_areas('eliminar') then
      raise exception using errcode = '42501', message = 'Crear tipos de elemento requiere permiso de eliminación.';
    end if;
  elsif not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para editar tipos de elemento.';
  end if;

  if v_id is not null then
    select * into v_actual
    from infraestructura.tipos_elemento as tipo
    where tipo.id = v_id
    for update;

    if not found then
      raise exception using errcode = 'P0002', message = 'El tipo de elemento no existe.';
    end if;
  end if;

  if v_subcategoria_id is null or not exists (
    select 1
    from infraestructura.subcategorias_elemento as subcategoria
    where subcategoria.id = v_subcategoria_id
  ) then
    raise exception using errcode = '22023', message = 'La subcategoría seleccionada no existe.';
  end if;

  select categoria.codigo into v_categoria
  from infraestructura.subcategorias_elemento as subcategoria
  join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
  where subcategoria.id = v_subcategoria_id;

  if v_categoria = 'arquitectonicos' then
    if v_aplicacion is null or v_aplicacion not in ('piso', 'pared', 'techo', 'otro') then
      raise exception using errcode = '22023', message = 'Seleccione una aplicación arquitectónica válida.';
    end if;
  else
    v_aplicacion := null;
  end if;

  v_nombre := regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g');
  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre del tipo debe tener entre 2 y 160 caracteres.';
  end if;

  if exists (
    select 1
    from infraestructura.tipos_elemento as existente
    where existente.subcategoria_id = v_subcategoria_id
      and existente.id is distinct from v_id
      and lower(regexp_replace(btrim(existente.nombre), '[[:space:]]+', ' ', 'g')) = lower(v_nombre)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe un tipo con ese nombre en la subcategoría.';
  end if;

  if v_id is null then
    insert into infraestructura.tipos_elemento (
      subcategoria_id,
      nombre,
      aplicacion_arquitectonica,
      es_activo
    ) values (
      v_subcategoria_id,
      v_nombre,
      v_aplicacion,
      true
    )
    returning id into v_id;
  else
    update infraestructura.tipos_elemento
    set
      subcategoria_id = v_subcategoria_id,
      nombre = v_nombre,
      aplicacion_arquitectonica = v_aplicacion
    where id = v_id;
  end if;

  select to_jsonb(tipo) into v_guardado
  from infraestructura.tipos_elemento as tipo
  where tipo.id = v_id;

  return v_guardado;
end;
$$;

create or replace view public.vw_areas_gestion
with (security_invoker = false)
as
select
  area.id,
  area.instalacion_id,
  instalacion.nombre as instalacion_nombre,
  instalacion.es_activo as instalacion_es_activo,
  area.area_padre_id,
  padre.nombre as area_padre_nombre,
  area.tipo_area_id,
  tipo_area.nombre as tipo_area,
  tipo_area.es_activo as tipo_area_es_activo,
  area.nombre,
  area.notas,
  area.es_activo,
  area.created_at,
  area.actualizado_por,
  area.actualizado_at,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', deporte.id,
        'nombre', deporte.nombre,
        'es_activo', deporte.es_activo
      )
      order by deporte.orden, deporte.nombre
    )
    from infraestructura.area_deportes as area_deporte
    join eventos.deportes as deporte on deporte.id = area_deporte.deporte_id
    where area_deporte.area_id = area.id
  ), '[]'::jsonb) as deportes,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', elemento.id,
        'tipo_elemento_id', elemento.tipo_elemento_id,
        'tipo_elemento', tipo_elemento.nombre,
        'aplicacion_arquitectonica', tipo_elemento.aplicacion_arquitectonica,
        'categoria_id', categoria.id,
        'categoria_codigo', categoria.codigo,
        'categoria', categoria.nombre,
        'categoria_orden', categoria.orden,
        'subcategoria_id', subcategoria.id,
        'subcategoria_codigo', subcategoria.codigo,
        'subcategoria', subcategoria.nombre,
        'subcategoria_orden', subcategoria.orden,
        'cantidad', elemento.cantidad,
        'potencia_watts', elemento.potencia_watts,
        'largo_m', elemento.largo_m,
        'ancho_m', elemento.ancho_m,
        'codigo_insumo', elemento.codigo_insumo,
        'codigo_presentacion', elemento.codigo_presentacion,
        'notas', elemento.notas,
        'es_activo', elemento.es_activo,
        'actualizado_at', elemento.actualizado_at
      )
      order by categoria.orden, subcategoria.orden, tipo_elemento.nombre, elemento.created_at, elemento.id
    )
    from infraestructura.area_elementos as elemento
    join infraestructura.tipos_elemento as tipo_elemento on tipo_elemento.id = elemento.tipo_elemento_id
    join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo_elemento.subcategoria_id
    join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
    where elemento.area_id = area.id
  ), '[]'::jsonb) as elementos,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'categoria_id', resumen.categoria_id,
        'categoria', resumen.categoria,
        'categoria_orden', resumen.categoria_orden,
        'cantidad_elementos', resumen.cantidad_elementos,
        'potencia_total_watts', resumen.potencia_total_watts,
        'superficie_total_m2', resumen.superficie_total_m2
      )
      order by resumen.categoria_orden
    )
    from (
      select
        categoria.id as categoria_id,
        categoria.nombre as categoria,
        categoria.orden as categoria_orden,
        sum(elemento.cantidad)::integer as cantidad_elementos,
        sum(elemento.cantidad * coalesce(elemento.potencia_watts, 0)) as potencia_total_watts,
        sum(elemento.cantidad * coalesce(elemento.largo_m, 0) * coalesce(elemento.ancho_m, 0)) as superficie_total_m2
      from infraestructura.area_elementos as elemento
      join infraestructura.tipos_elemento as tipo_elemento on tipo_elemento.id = elemento.tipo_elemento_id
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo_elemento.subcategoria_id
      join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
      where elemento.area_id = area.id and elemento.es_activo
      group by categoria.id, categoria.nombre, categoria.orden
    ) as resumen
  ), '[]'::jsonb) as totales_categoria,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'categoria_id', resumen.categoria_id,
        'categoria', resumen.categoria,
        'subcategoria_id', resumen.subcategoria_id,
        'subcategoria', resumen.subcategoria,
        'subcategoria_orden', resumen.subcategoria_orden,
        'cantidad_elementos', resumen.cantidad_elementos,
        'potencia_total_watts', resumen.potencia_total_watts,
        'superficie_total_m2', resumen.superficie_total_m2
      )
      order by resumen.categoria_orden, resumen.subcategoria_orden
    )
    from (
      select
        categoria.id as categoria_id,
        categoria.nombre as categoria,
        categoria.orden as categoria_orden,
        subcategoria.id as subcategoria_id,
        subcategoria.nombre as subcategoria,
        subcategoria.orden as subcategoria_orden,
        sum(elemento.cantidad)::integer as cantidad_elementos,
        sum(elemento.cantidad * coalesce(elemento.potencia_watts, 0)) as potencia_total_watts,
        sum(elemento.cantidad * coalesce(elemento.largo_m, 0) * coalesce(elemento.ancho_m, 0)) as superficie_total_m2
      from infraestructura.area_elementos as elemento
      join infraestructura.tipos_elemento as tipo_elemento on tipo_elemento.id = elemento.tipo_elemento_id
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo_elemento.subcategoria_id
      join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
      where elemento.area_id = area.id and elemento.es_activo
      group by categoria.id, categoria.nombre, categoria.orden, subcategoria.id, subcategoria.nombre, subcategoria.orden
    ) as resumen
  ), '[]'::jsonb) as totales_subcategoria,
  coalesce((
    select count(*)::integer
    from infraestructura.area_elementos as elemento
    where elemento.area_id = area.id and elemento.es_activo
  ), 0) as elementos_activos,
  coalesce((
    select sum(elemento.cantidad)::integer
    from infraestructura.area_elementos as elemento
    where elemento.area_id = area.id and elemento.es_activo
  ), 0) as cantidad_elementos_activos,
  coalesce((
    select sum(elemento.cantidad * coalesce(elemento.potencia_watts, 0))
    from infraestructura.area_elementos as elemento
    where elemento.area_id = area.id and elemento.es_activo
  ), 0) as potencia_total_watts,
  coalesce((
    select sum(elemento.cantidad * coalesce(elemento.largo_m, 0) * coalesce(elemento.ancho_m, 0))
    from infraestructura.area_elementos as elemento
    where elemento.area_id = area.id and elemento.es_activo
  ), 0) as superficie_total_m2
from infraestructura.areas_instalacion as area
join infraestructura.instalaciones_deportivas as instalacion on instalacion.id = area.instalacion_id
join infraestructura.tipos_area as tipo_area on tipo_area.id = area.tipo_area_id
left join infraestructura.areas_instalacion as padre on padre.id = area.area_padre_id
where infraestructura_privado.tiene_permiso_areas('ver');

grant select on public.vw_areas_gestion to authenticated;

notify pgrst, 'reload schema';

commit;

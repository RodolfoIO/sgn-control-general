begin;

alter table infraestructura.subcategorias_elemento
  add column if not exists es_activo boolean not null default true,
  add column if not exists actualizado_por uuid,
  add column if not exists actualizado_at timestamptz;

alter table infraestructura.subcategorias_elemento
  drop constraint if exists subcategorias_elemento_categoria_id_nombre_key;

create unique index if not exists subcategorias_elemento_categoria_nombre_normalizado_uidx
  on infraestructura.subcategorias_elemento (
    categoria_id,
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

alter table infraestructura_privado.areas_gestion_auditoria
  drop constraint if exists areas_gestion_auditoria_entidad_check;

alter table infraestructura_privado.areas_gestion_auditoria
  add constraint areas_gestion_auditoria_entidad_check
  check (entidad in ('area', 'elemento', 'tipo_elemento', 'tipo_area', 'subcategoria_elemento'));

create or replace function infraestructura_privado.registrar_auditoria_areas_gestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entidad text;
  v_area_id uuid;
  v_operacion text;
begin
  new.actualizado_por := (select auth.uid());
  new.actualizado_at := statement_timestamp();

  if tg_table_name = 'areas_instalacion' then
    v_entidad := 'area';
    v_area_id := new.id;
  elsif tg_table_name = 'area_elementos' then
    v_entidad := 'elemento';
    v_area_id := new.area_id;
  elsif tg_table_name = 'tipos_area' then
    v_entidad := 'tipo_area';
    v_area_id := null;
  elsif tg_table_name = 'subcategorias_elemento' then
    v_entidad := 'subcategoria_elemento';
    v_area_id := null;
  else
    v_entidad := 'tipo_elemento';
    v_area_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif new.es_activo is distinct from old.es_activo then
    v_operacion := case when coalesce(new.es_activo, false) then 'activar' else 'desactivar' end;
  else
    v_operacion := 'editar';
  end if;

  insert into infraestructura_privado.areas_gestion_auditoria (
    entidad,
    entidad_id,
    area_id,
    operacion,
    datos_anteriores,
    datos_nuevos,
    cambiado_por,
    cambiado_at
  ) values (
    v_entidad,
    new.id,
    v_area_id,
    v_operacion,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new),
    new.actualizado_por,
    new.actualizado_at
  );

  return new;
end;
$$;

revoke all on function infraestructura_privado.registrar_auditoria_areas_gestion() from public, anon, authenticated;

drop trigger if exists subcategorias_elemento_auditar_cambio on infraestructura.subcategorias_elemento;
create trigger subcategorias_elemento_auditar_cambio
before insert or update on infraestructura.subcategorias_elemento
for each row execute function infraestructura_privado.registrar_auditoria_areas_gestion();

create or replace function public.areas_subcategoria_elemento_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_categoria_id uuid := nullif(coalesce(p_datos ->> 'categoria_id', ''), '')::uuid;
  v_nombre text;
  v_codigo text;
  v_orden integer;
  v_actual infraestructura.subcategorias_elemento%rowtype;
  v_guardado jsonb;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos de la subcategoría son obligatorios.';
  end if;

  if v_id is null then
    if not infraestructura_privado.tiene_permiso_areas('eliminar') then
      raise exception using errcode = '42501', message = 'Crear subcategorías requiere permiso de eliminación.';
    end if;
  elsif not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para editar subcategorías.';
  end if;

  if v_id is not null then
    select * into v_actual
    from infraestructura.subcategorias_elemento as subcategoria
    where subcategoria.id = v_id
    for update;

    if not found then
      raise exception using errcode = 'P0002', message = 'La subcategoría no existe.';
    end if;
    if v_categoria_id is distinct from v_actual.categoria_id then
      raise exception using errcode = '22023', message = 'La subcategoría no puede cambiarse de categoría.';
    end if;
  else
    if v_categoria_id is null then
      raise exception using errcode = '22023', message = 'Seleccione una categoría.';
    end if;

    perform 1
    from infraestructura.categorias_elemento as categoria
    where categoria.id = v_categoria_id
    for update;

    if not found then
      raise exception using errcode = '22023', message = 'La categoría seleccionada no existe.';
    end if;
  end if;

  v_nombre := regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g');
  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre de la subcategoría debe tener entre 2 y 160 caracteres.';
  end if;

  if exists (
    select 1
    from infraestructura.subcategorias_elemento as existente
    where existente.categoria_id = v_categoria_id
      and existente.id is distinct from v_id
      and lower(regexp_replace(btrim(existente.nombre), '[[:space:]]+', ' ', 'g')) = lower(v_nombre)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe una subcategoría con ese nombre en la categoría.';
  end if;

  if v_id is null then
    select coalesce(max(orden), 0) + 1
    into v_orden
    from infraestructura.subcategorias_elemento as subcategoria
    where subcategoria.categoria_id = v_categoria_id;

    if v_orden > 32767 then
      raise exception using errcode = '22023', message = 'No hay más posiciones disponibles para subcategorías.';
    end if;

    v_id := gen_random_uuid();
    v_codigo := 'personalizada_' || replace(v_id::text, '-', '');

    insert into infraestructura.subcategorias_elemento (
      id,
      categoria_id,
      codigo,
      nombre,
      orden,
      es_activo
    ) values (
      v_id,
      v_categoria_id,
      v_codigo,
      v_nombre,
      v_orden::smallint,
      true
    );
  else
    update infraestructura.subcategorias_elemento
    set nombre = v_nombre
    where id = v_id;
  end if;

  select to_jsonb(subcategoria) into v_guardado
  from infraestructura.subcategorias_elemento as subcategoria
  where subcategoria.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.areas_subcategoria_elemento_cambiar_estado(
  p_id uuid,
  p_es_activo boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para desactivar o reactivar subcategorías.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'La subcategoría y el estado son obligatorios.';
  end if;
  if not exists (
    select 1
    from infraestructura.subcategorias_elemento as subcategoria
    where subcategoria.id = p_id
  ) then
    raise exception using errcode = 'P0002', message = 'La subcategoría no existe.';
  end if;

  update infraestructura.subcategorias_elemento
  set es_activo = p_es_activo
  where id = p_id;

  select to_jsonb(subcategoria) into v_guardado
  from infraestructura.subcategorias_elemento as subcategoria
  where subcategoria.id = p_id;

  return v_guardado;
end;
$$;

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
      where infraestructura_privado.instalacion_en_alcance_areas(instalacion.id)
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
          'orden', subcategoria.orden,
          'es_activo', subcategoria.es_activo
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

  if (
    v_id is null
    or v_subcategoria_id is distinct from v_actual.subcategoria_id
  ) and not exists (
    select 1
    from infraestructura.subcategorias_elemento as subcategoria
    where subcategoria.id = v_subcategoria_id
      and subcategoria.es_activo
  ) then
    raise exception using errcode = '22023', message = 'La subcategoría seleccionada está inactiva.';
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
    join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
    where tipo.id = v_tipo_elemento_id
      and tipo.es_activo
      and subcategoria.es_activo
  ) then
    raise exception using errcode = '22023', message = 'El tipo de elemento o su subcategoría está inactivo.';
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

revoke all on function public.areas_subcategoria_elemento_guardar(jsonb) from public, anon;
revoke all on function public.areas_subcategoria_elemento_cambiar_estado(uuid, boolean) from public, anon;
grant execute on function public.areas_subcategoria_elemento_guardar(jsonb) to authenticated;
grant execute on function public.areas_subcategoria_elemento_cambiar_estado(uuid, boolean) to authenticated;

comment on function public.areas_subcategoria_elemento_guardar is
  'Crea subcategorías con permiso de eliminación y renombra subcategorías existentes con permiso de edición.';
comment on function public.areas_subcategoria_elemento_cambiar_estado is
  'Desactiva o reactiva subcategorías sin borrar sus tipos ni los elementos históricos.';

notify pgrst, 'reload schema';

commit;

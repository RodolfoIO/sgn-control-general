begin;

insert into public.paginas (nombre)
values ('gestión de áreas de instalaciones')
on conflict (nombre) do nothing;

create schema if not exists infraestructura_privado;
revoke all on schema infraestructura_privado from public, anon;
grant usage on schema infraestructura_privado to authenticated;

create or replace function infraestructura_privado.tiene_permiso_areas(p_permiso text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from autorizacion.acceso_paginas as acceso
          join public.paginas as pagina on pagina.id = acceso.pagina_id
          where acceso.rol_id = perfil.rol_id
            and acceso.area_id is not distinct from perfil.area_id
            and pagina.nombre = 'gestión de áreas de instalaciones'
            and case p_permiso
              when 'ver' then acceso.permiso_ver
              when 'editar' then acceso.permiso_editar
              when 'eliminar' then acceso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

revoke all on function infraestructura_privado.tiene_permiso_areas(text) from public, anon;
grant execute on function infraestructura_privado.tiene_permiso_areas(text) to authenticated;

create table if not exists infraestructura.tipos_area (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz
);

create unique index if not exists tipos_area_nombre_normalizado_uidx
  on infraestructura.tipos_area (
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

insert into infraestructura.tipos_area (nombre) values
  ('Gimnasio Polideportivo'),
  ('Servicio sanitario'),
  ('Salón de entrenamiento'),
  ('Cancha'),
  ('Pasillo'),
  ('Vestidor'),
  ('Graderío'),
  ('Área administrativa'),
  ('Bodega'),
  ('Otro')
on conflict do nothing;

create table if not exists infraestructura.categorias_elemento (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null unique check (btrim(nombre) <> ''),
  orden smallint not null unique,
  created_at timestamptz not null default statement_timestamp()
);

insert into infraestructura.categorias_elemento (codigo, nombre, orden) values
  ('arquitectonicos', 'Elementos arquitectónicos', 1),
  ('instalaciones_equipamiento', 'Elementos de instalaciones y equipamiento', 2)
on conflict (codigo) do update
set nombre = excluded.nombre, orden = excluded.orden;

create table if not exists infraestructura.subcategorias_elemento (
  id uuid primary key default gen_random_uuid(),
  categoria_id uuid not null references infraestructura.categorias_elemento(id) on delete restrict,
  codigo text not null unique,
  nombre text not null check (btrim(nombre) <> ''),
  orden smallint not null,
  created_at timestamptz not null default statement_timestamp(),
  unique (categoria_id, nombre),
  unique (categoria_id, orden)
);

insert into infraestructura.subcategorias_elemento (categoria_id, codigo, nombre, orden)
select categoria.id, seed.codigo, seed.nombre, seed.orden
from (
  values
    ('arquitectonicos', 'puertas_portones', 'Puertas y portones', 1),
    ('arquitectonicos', 'ventanas', 'Ventanas', 2),
    ('arquitectonicos', 'paredes_divisiones', 'Paredes y divisiones', 3),
    ('arquitectonicos', 'pisos_pavimentos', 'Pisos y pavimentos', 4),
    ('arquitectonicos', 'techos_cielos', 'Techos y cielos falsos', 5),
    ('arquitectonicos', 'pintura_recubrimientos', 'Pintura y recubrimientos', 6),
    ('arquitectonicos', 'superficies_acabados', 'Superficies y acabados', 7),
    ('arquitectonicos', 'gradas_pasamanos', 'Gradas y pasamanos', 8),
    ('instalaciones_equipamiento', 'aparatos_sanitarios', 'Aparatos sanitarios y grifería', 1),
    ('instalaciones_equipamiento', 'accesorios_sanitarios', 'Accesorios sanitarios', 2),
    ('instalaciones_equipamiento', 'instalaciones_electricas', 'Instalaciones eléctricas', 3),
    ('instalaciones_equipamiento', 'iluminacion', 'Iluminación', 4),
    ('instalaciones_equipamiento', 'equipamiento_fijo', 'Equipamiento fijo', 5)
) as seed(categoria_codigo, codigo, nombre, orden)
join infraestructura.categorias_elemento as categoria
  on categoria.codigo = seed.categoria_codigo
on conflict (codigo) do update
set categoria_id = excluded.categoria_id,
    nombre = excluded.nombre,
    orden = excluded.orden;

create table if not exists infraestructura.tipos_elemento (
  id uuid primary key default gen_random_uuid(),
  subcategoria_id uuid not null references infraestructura.subcategorias_elemento(id) on delete restrict,
  nombre text not null check (btrim(nombre) <> ''),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz
);

create unique index if not exists tipos_elemento_nombre_normalizado_uidx
  on infraestructura.tipos_elemento (
    subcategoria_id,
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

insert into infraestructura.tipos_elemento (subcategoria_id, nombre)
select subcategoria.id, seed.nombre
from (
  values
    ('puertas_portones', 'Puerta peatonal'),
    ('puertas_portones', 'Portón'),
    ('ventanas', 'Ventana corrediza'),
    ('ventanas', 'Ventana fija'),
    ('ventanas', 'Claraboya'),
    ('paredes_divisiones', 'Pared de bloque'),
    ('paredes_divisiones', 'Tabique'),
    ('paredes_divisiones', 'División liviana'),
    ('pisos_pavimentos', 'Piso de concreto'),
    ('pisos_pavimentos', 'Duela'),
    ('pisos_pavimentos', 'Superficie sintética'),
    ('pisos_pavimentos', 'Cerámica'),
    ('pisos_pavimentos', 'Pasto natural'),
    ('techos_cielos', 'Cielo falso'),
    ('techos_cielos', 'Estructura de techo'),
    ('techos_cielos', 'Lámina de techo'),
    ('pintura_recubrimientos', 'Pintura interior'),
    ('pintura_recubrimientos', 'Pintura exterior'),
    ('pintura_recubrimientos', 'Recubrimiento protector'),
    ('superficies_acabados', 'Acabado de muro'),
    ('superficies_acabados', 'Acabado de piso'),
    ('superficies_acabados', 'Zócalo'),
    ('superficies_acabados', 'Pasillo'),
    ('gradas_pasamanos', 'Graderío'),
    ('gradas_pasamanos', 'Escalera'),
    ('gradas_pasamanos', 'Pasamanos'),
    ('gradas_pasamanos', 'Baranda'),
    ('aparatos_sanitarios', 'Lavamanos'),
    ('aparatos_sanitarios', 'Inodoro'),
    ('aparatos_sanitarios', 'Mingitorio'),
    ('aparatos_sanitarios', 'Urinario'),
    ('aparatos_sanitarios', 'Ducha'),
    ('aparatos_sanitarios', 'Grifo'),
    ('aparatos_sanitarios', 'Mezcladora'),
    ('accesorios_sanitarios', 'Dispensador de jabón'),
    ('accesorios_sanitarios', 'Portarrollos'),
    ('accesorios_sanitarios', 'Secador de manos'),
    ('accesorios_sanitarios', 'Espejo'),
    ('accesorios_sanitarios', 'Barra de apoyo'),
    ('instalaciones_electricas', 'Tomacorriente'),
    ('instalaciones_electricas', 'Interruptor'),
    ('instalaciones_electricas', 'Tablero eléctrico'),
    ('instalaciones_electricas', 'Caja eléctrica'),
    ('instalaciones_electricas', 'Conexión eléctrica'),
    ('iluminacion', 'Luminaria LED'),
    ('iluminacion', 'Lámpara'),
    ('iluminacion', 'Reflector'),
    ('iluminacion', 'Panel LED'),
    ('iluminacion', 'Sistema de iluminación'),
    ('equipamiento_fijo', 'Bebedero'),
    ('equipamiento_fijo', 'Extractor'),
    ('equipamiento_fijo', 'Ventilador de techo'),
    ('equipamiento_fijo', 'Aire acondicionado'),
    ('equipamiento_fijo', 'Equipo fijo')
) as seed(subcategoria_codigo, nombre)
join infraestructura.subcategorias_elemento as subcategoria
  on subcategoria.codigo = seed.subcategoria_codigo
where not exists (
  select 1
  from infraestructura.tipos_elemento as existente
  where existente.subcategoria_id = subcategoria.id
    and lower(regexp_replace(btrim(existente.nombre), '[[:space:]]+', ' ', 'g'))
      = lower(regexp_replace(btrim(seed.nombre), '[[:space:]]+', ' ', 'g'))
);

create table if not exists infraestructura.areas_instalacion (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  area_padre_id uuid references infraestructura.areas_instalacion(id) on delete restrict,
  tipo_area_id uuid not null references infraestructura.tipos_area(id) on delete restrict,
  nombre text not null check (btrim(nombre) <> ''),
  notas text check (notas is null or length(notas) <= 2000),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz,
  constraint areas_instalacion_padre_distinto check (area_padre_id is null or area_padre_id <> id)
);

create index if not exists areas_instalacion_instalacion_padre_idx
  on infraestructura.areas_instalacion (instalacion_id, area_padre_id, nombre);

create unique index if not exists areas_instalacion_nombre_hermano_uidx
  on infraestructura.areas_instalacion (
    instalacion_id,
    coalesce(area_padre_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

create table if not exists infraestructura.area_deportes (
  area_id uuid not null references infraestructura.areas_instalacion(id) on delete restrict,
  deporte_id smallint not null references eventos.deportes(id) on delete restrict,
  primary key (area_id, deporte_id)
);

create table if not exists infraestructura.area_elementos (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references infraestructura.areas_instalacion(id) on delete restrict,
  tipo_elemento_id uuid not null references infraestructura.tipos_elemento(id) on delete restrict,
  cantidad integer not null default 1 check (cantidad > 0),
  potencia_watts numeric(12, 2) check (potencia_watts is null or potencia_watts > 0),
  largo_m numeric(10, 2) check (largo_m is null or largo_m > 0),
  ancho_m numeric(10, 2) check (ancho_m is null or ancho_m > 0),
  notas text check (notas is null or length(notas) <= 2000),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz
);

create index if not exists area_elementos_area_tipo_idx
  on infraestructura.area_elementos (area_id, tipo_elemento_id, es_activo);

create table if not exists infraestructura_privado.areas_gestion_auditoria (
  id uuid primary key default gen_random_uuid(),
  entidad text not null check (entidad in ('area', 'elemento', 'tipo_elemento')),
  entidad_id uuid not null,
  area_id uuid,
  operacion text not null check (operacion in ('crear', 'editar', 'activar', 'desactivar')),
  datos_anteriores jsonb,
  datos_nuevos jsonb not null,
  cambiado_por uuid,
  cambiado_at timestamptz not null default statement_timestamp()
);

create index if not exists areas_gestion_auditoria_area_idx
  on infraestructura_privado.areas_gestion_auditoria (area_id, cambiado_at desc);

alter table infraestructura_privado.areas_gestion_auditoria enable row level security;
revoke all on table infraestructura_privado.areas_gestion_auditoria from public, anon, authenticated;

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

drop trigger if exists areas_instalacion_auditar_cambio on infraestructura.areas_instalacion;
create trigger areas_instalacion_auditar_cambio
before insert or update on infraestructura.areas_instalacion
for each row execute function infraestructura_privado.registrar_auditoria_areas_gestion();

drop trigger if exists area_elementos_auditar_cambio on infraestructura.area_elementos;
create trigger area_elementos_auditar_cambio
before insert or update on infraestructura.area_elementos
for each row execute function infraestructura_privado.registrar_auditoria_areas_gestion();

drop trigger if exists tipos_elemento_auditar_cambio on infraestructura.tipos_elemento;
create trigger tipos_elemento_auditar_cambio
before insert or update on infraestructura.tipos_elemento
for each row execute function infraestructura_privado.registrar_auditoria_areas_gestion();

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
          'es_activo', tipo.es_activo
        )
        order by subcategoria.orden, tipo.nombre
      )
      from infraestructura.tipos_elemento as tipo
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.areas_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_instalacion_id uuid;
  v_padre_id uuid := nullif(coalesce(p_datos ->> 'area_padre_id', ''), '')::uuid;
  v_tipo_area_id uuid := nullif(coalesce(p_datos ->> 'tipo_area_id', ''), '')::uuid;
  v_nombre text;
  v_notas text;
  v_actual infraestructura.areas_instalacion%rowtype;
  v_padre infraestructura.areas_instalacion%rowtype;
  v_tipo_anterior uuid;
  v_ciclo boolean := false;
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para guardar áreas de instalaciones.';
  end if;
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos del área son obligatorios.';
  end if;

  v_instalacion_id := nullif(coalesce(p_datos ->> 'instalacion_id', ''), '')::uuid;
  v_nombre := regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g');
  v_notas := nullif(btrim(coalesce(p_datos ->> 'notas', '')), '');

  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre del área debe tener entre 2 y 160 caracteres.';
  end if;
  if length(coalesce(v_notas, '')) > 2000 then
    raise exception using errcode = '22023', message = 'Las notas no pueden exceder 2000 caracteres.';
  end if;
  if v_tipo_area_id is null or not exists (
    select 1 from infraestructura.tipos_area as tipo where tipo.id = v_tipo_area_id
  ) then
    raise exception using errcode = '22023', message = 'El tipo de área seleccionado no existe.';
  end if;

  if v_id is null then
    if v_instalacion_id is null or not exists (
      select 1
      from infraestructura.instalaciones_deportivas as instalacion
      where instalacion.id = v_instalacion_id
        and coalesce(instalacion.es_activo, true)
    ) then
      raise exception using errcode = '22023', message = 'La instalación debe existir y estar activa para crear áreas.';
    end if;
    if not exists (
      select 1 from infraestructura.tipos_area as tipo
      where tipo.id = v_tipo_area_id and tipo.es_activo
    ) then
      raise exception using errcode = '22023', message = 'El tipo de área seleccionado está inactivo.';
    end if;
  else
    select * into v_actual
    from infraestructura.areas_instalacion as area
    where area.id = v_id
    for update;

    if not found then
      raise exception using errcode = 'P0002', message = 'El área no existe.';
    end if;
    v_instalacion_id := v_actual.instalacion_id;
    v_tipo_anterior := v_actual.tipo_area_id;
    if v_tipo_area_id is distinct from v_tipo_anterior and not exists (
      select 1 from infraestructura.tipos_area as tipo
      where tipo.id = v_tipo_area_id and tipo.es_activo
    ) then
      raise exception using errcode = '22023', message = 'El tipo de área seleccionado está inactivo.';
    end if;
  end if;

  if v_padre_id is not null then
    select * into v_padre
    from infraestructura.areas_instalacion as padre
    where padre.id = v_padre_id;

    if not found then
      raise exception using errcode = '22023', message = 'El área padre seleccionada no existe.';
    end if;
    if v_padre.instalacion_id <> v_instalacion_id then
      raise exception using errcode = '22023', message = 'El área padre debe pertenecer a la misma instalación.';
    end if;
    if v_padre_id = v_id then
      raise exception using errcode = '22023', message = 'Un área no puede ser su propio padre.';
    end if;
    if (v_id is null or coalesce(v_actual.es_activo, true)) and not v_padre.es_activo then
      raise exception using errcode = '22023', message = 'No se puede asignar un área activa bajo un padre inactivo.';
    end if;

    if v_id is not null then
      with recursive ancestros as (
        select padre.id, padre.area_padre_id
        from infraestructura.areas_instalacion as padre
        where padre.id = v_padre_id
        union all
        select superior.id, superior.area_padre_id
        from infraestructura.areas_instalacion as superior
        join ancestros on ancestros.area_padre_id = superior.id
      )
      select exists (select 1 from ancestros where ancestros.id = v_id)
      into v_ciclo;

      if v_ciclo then
        raise exception using errcode = '22023', message = 'El área padre genera un ciclo en la jerarquía.';
      end if;
    end if;
  end if;

  if exists (
    select 1
    from infraestructura.areas_instalacion as existente
    where existente.instalacion_id = v_instalacion_id
      and existente.area_padre_id is not distinct from v_padre_id
      and existente.id is distinct from v_id
      and lower(regexp_replace(btrim(existente.nombre), '[[:space:]]+', ' ', 'g')) = lower(v_nombre)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe un área con ese nombre entre las áreas hermanas.';
  end if;

  if v_id is null then
    insert into infraestructura.areas_instalacion (
      instalacion_id,
      area_padre_id,
      tipo_area_id,
      nombre,
      notas,
      es_activo
    ) values (
      v_instalacion_id,
      v_padre_id,
      v_tipo_area_id,
      v_nombre,
      v_notas,
      true
    )
    returning id into v_id;
  else
    update infraestructura.areas_instalacion
    set
      area_padre_id = v_padre_id,
      tipo_area_id = v_tipo_area_id,
      nombre = v_nombre,
      notas = v_notas
    where id = v_id;
  end if;

  if jsonb_typeof(coalesce(p_datos -> 'deportes_ids', '[]'::jsonb)) <> 'array' then
    raise exception using errcode = '22023', message = 'Los deportes del área deben enviarse como una lista.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(p_datos -> 'deportes_ids', '[]'::jsonb)) as valor
    where valor !~ '^[0-9]+$'
  ) then
    raise exception using errcode = '22023', message = 'Uno de los deportes seleccionados no es válido.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(p_datos -> 'deportes_ids', '[]'::jsonb)) as valor
    where not exists (
      select 1 from eventos.deportes as deporte where deporte.id = valor::smallint
    )
  ) then
    raise exception using errcode = '22023', message = 'Uno de los deportes seleccionados no existe.';
  end if;

  delete from infraestructura.area_deportes where area_id = v_id;
  insert into infraestructura.area_deportes (area_id, deporte_id)
  select distinct v_id, valor::smallint
  from jsonb_array_elements_text(coalesce(p_datos -> 'deportes_ids', '[]'::jsonb)) as valor;

  select to_jsonb(area) into v_guardado
  from infraestructura.areas_instalacion as area
  where area.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.areas_cambiar_estado(p_id uuid, p_es_activo boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_area infraestructura.areas_instalacion%rowtype;
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para cambiar el estado de las áreas.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'El área y el estado son obligatorios.';
  end if;

  select * into v_area
  from infraestructura.areas_instalacion as area
  where area.id = p_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'El área no existe.';
  end if;

  if not p_es_activo and exists (
    select 1
    from infraestructura.areas_instalacion as hija
    where hija.area_padre_id = p_id and hija.es_activo
  ) then
    raise exception using errcode = '23514', message = 'Desactive primero las subáreas activas antes de desactivar esta área.';
  end if;

  if p_es_activo and v_area.area_padre_id is not null and exists (
    select 1
    from infraestructura.areas_instalacion as padre
    where padre.id = v_area.area_padre_id and not padre.es_activo
  ) then
    raise exception using errcode = '23514', message = 'No se puede activar un área cuyo padre está inactivo.';
  end if;

  update infraestructura.areas_instalacion
  set es_activo = p_es_activo
  where id = p_id;

  select to_jsonb(area) into v_guardado
  from infraestructura.areas_instalacion as area
  where area.id = p_id;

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

  v_cantidad := coalesce(nullif(coalesce(p_datos ->> 'cantidad', ''), '')::integer, 0);
  v_potencia := nullif(coalesce(p_datos ->> 'potencia_watts', ''), '')::numeric(12, 2);
  v_largo := nullif(coalesce(p_datos ->> 'largo_m', ''), '')::numeric(10, 2);
  v_ancho := nullif(coalesce(p_datos ->> 'ancho_m', ''), '')::numeric(10, 2);
  v_notas := nullif(btrim(coalesce(p_datos ->> 'notas', '')), '');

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

  if v_id is null then
    insert into infraestructura.area_elementos (
      area_id,
      tipo_elemento_id,
      cantidad,
      potencia_watts,
      largo_m,
      ancho_m,
      notas,
      es_activo
    ) values (
      v_area_id,
      v_tipo_elemento_id,
      v_cantidad,
      v_potencia,
      v_largo,
      v_ancho,
      v_notas,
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
      notas = v_notas
    where id = v_id;
  end if;

  select to_jsonb(elemento) into v_guardado
  from infraestructura.area_elementos as elemento
  where elemento.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.areas_elemento_cambiar_estado(p_id uuid, p_es_activo boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_elemento infraestructura.area_elementos%rowtype;
  v_area_activa boolean;
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para cambiar el estado de los elementos.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'El elemento y el estado son obligatorios.';
  end if;

  select * into v_elemento
  from infraestructura.area_elementos as elemento
  where elemento.id = p_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'El elemento no existe.';
  end if;

  select area.es_activo into v_area_activa
  from infraestructura.areas_instalacion as area
  where area.id = v_elemento.area_id;

  if not coalesce(v_area_activa, false) then
    raise exception using errcode = '23514', message = 'No se pueden modificar elementos de un área inactiva.';
  end if;

  update infraestructura.area_elementos
  set es_activo = p_es_activo
  where id = p_id;

  select to_jsonb(elemento) into v_guardado
  from infraestructura.area_elementos as elemento
  where elemento.id = p_id;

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
    insert into infraestructura.tipos_elemento (subcategoria_id, nombre, es_activo)
    values (v_subcategoria_id, v_nombre, true)
    returning id into v_id;
  else
    update infraestructura.tipos_elemento
    set subcategoria_id = v_subcategoria_id, nombre = v_nombre
    where id = v_id;
  end if;

  select to_jsonb(tipo) into v_guardado
  from infraestructura.tipos_elemento as tipo
  where tipo.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.areas_tipo_elemento_cambiar_estado(p_id uuid, p_es_activo boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para cambiar el estado de los tipos de elemento.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'El tipo de elemento y el estado son obligatorios.';
  end if;
  if not exists (select 1 from infraestructura.tipos_elemento as tipo where tipo.id = p_id) then
    raise exception using errcode = 'P0002', message = 'El tipo de elemento no existe.';
  end if;

  update infraestructura.tipos_elemento
  set es_activo = p_es_activo
  where id = p_id;

  select to_jsonb(tipo) into v_guardado
  from infraestructura.tipos_elemento as tipo
  where tipo.id = p_id;

  return v_guardado;
end;
$$;

alter table infraestructura.tipos_area enable row level security;
alter table infraestructura.categorias_elemento enable row level security;
alter table infraestructura.subcategorias_elemento enable row level security;
alter table infraestructura.tipos_elemento enable row level security;
alter table infraestructura.areas_instalacion enable row level security;
alter table infraestructura.area_deportes enable row level security;
alter table infraestructura.area_elementos enable row level security;

revoke all on table infraestructura.tipos_area,
  infraestructura.categorias_elemento,
  infraestructura.subcategorias_elemento,
  infraestructura.tipos_elemento,
  infraestructura.areas_instalacion,
  infraestructura.area_deportes,
  infraestructura.area_elementos
from public, anon, authenticated;

revoke all on public.vw_areas_gestion from public, anon, authenticated;
grant select on public.vw_areas_gestion to authenticated;

revoke all on function public.areas_catalogos() from public, anon;
revoke all on function public.areas_guardar(jsonb) from public, anon;
revoke all on function public.areas_cambiar_estado(uuid, boolean) from public, anon;
revoke all on function public.areas_elemento_guardar(jsonb) from public, anon;
revoke all on function public.areas_elemento_cambiar_estado(uuid, boolean) from public, anon;
revoke all on function public.areas_tipo_elemento_guardar(jsonb) from public, anon;
revoke all on function public.areas_tipo_elemento_cambiar_estado(uuid, boolean) from public, anon;

grant execute on function public.areas_catalogos() to authenticated;
grant execute on function public.areas_guardar(jsonb) to authenticated;
grant execute on function public.areas_cambiar_estado(uuid, boolean) to authenticated;
grant execute on function public.areas_elemento_guardar(jsonb) to authenticated;
grant execute on function public.areas_elemento_cambiar_estado(uuid, boolean) to authenticated;
grant execute on function public.areas_tipo_elemento_guardar(jsonb) to authenticated;
grant execute on function public.areas_tipo_elemento_cambiar_estado(uuid, boolean) to authenticated;

comment on table infraestructura.areas_instalacion is
  'Jerarquía de áreas internas de las instalaciones deportivas.';
comment on table infraestructura.area_elementos is
  'Elementos arquitectónicos, instalaciones y equipamiento fijo asociados a un área.';
comment on function public.areas_elemento_guardar is
  'Crea elementos con permiso de eliminación y edita información con permiso de edición.';

notify pgrst, 'reload schema';

commit;

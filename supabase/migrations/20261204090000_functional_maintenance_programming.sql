-- Módulo de programación y seguimiento de mantenimiento funcional.
--
-- Depende de la jerarquía de áreas de instalaciones:
--   infraestructura.instalaciones_deportivas
--   infraestructura.areas_instalacion
--   infraestructura.area_elementos
--   infraestructura.tipos_elemento
--
-- Reglas principales:
--   * Un trabajo de mantenimiento se asocia a exactamente un tipo de elemento.
--   * Una programación es una sola actividad, aunque seleccione varias áreas.
--   * Los estados se calculan con la fecha de Guatemala y no se editan a mano.
--   * No hay borrado físico: solo activación/desactivación de catálogos.
--   * La finalización exige descripción y enlace de OneDrive.
--   * Al dar de baja a un colaborador, sus actividades no finalizadas se
--     reasignan al administrador de la instalación.

begin;

insert into public.paginas (nombre)
values
  ('programacion manuales mantenimiento funcional'),
  ('catálogo de trabajos de mantenimiento funcional')
on conflict (nombre) do nothing;

-- Inicializa el acceso con la misma configuración de las páginas análogas.
-- Los permisos pueden ajustarse después desde la administración de accesos.
insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina_nueva.id,
  acceso.rol_id,
  acceso.area_id,
  acceso.permiso_ver,
  acceso.permiso_editar,
  acceso.permiso_eliminar
from autorizacion.acceso_paginas as acceso
join public.paginas as pagina_origen
  on pagina_origen.id = acceso.pagina_id
join public.paginas as pagina_nueva
  on pagina_nueva.nombre = 'programacion manuales mantenimiento funcional'
where pagina_origen.nombre = 'cronograma manuales mantenimiento funcional'
on conflict (pagina_id, rol_id, area_id) do nothing;

insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina_nueva.id,
  acceso.rol_id,
  acceso.area_id,
  acceso.permiso_ver,
  acceso.permiso_editar,
  acceso.permiso_eliminar
from autorizacion.acceso_paginas as acceso
join public.paginas as pagina_origen
  on pagina_origen.id = acceso.pagina_id
join public.paginas as pagina_nueva
  on pagina_nueva.nombre = 'catálogo de trabajos de mantenimiento funcional'
where pagina_origen.nombre = 'gestión de áreas de instalaciones'
on conflict (pagina_id, rol_id, area_id) do nothing;

create schema if not exists mantenimiento_privado;
revoke all on schema mantenimiento_privado from public, anon;
grant usage on schema mantenimiento_privado to authenticated;

-- ---------------------------------------------------------------------------
-- Permisos y alcance
-- ---------------------------------------------------------------------------

create or replace function mantenimiento_privado.tiene_permiso(
  p_pagina text,
  p_permiso text
)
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
            and pagina.nombre = p_pagina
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

create or replace function mantenimiento_privado.tiene_permiso_programacion(
  p_permiso text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select mantenimiento_privado.tiene_permiso(
    'programacion manuales mantenimiento funcional',
    p_permiso
  );
$$;

create or replace function mantenimiento_privado.tiene_permiso_catalogo(
  p_permiso text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select mantenimiento_privado.tiene_permiso(
    'catálogo de trabajos de mantenimiento funcional',
    p_permiso
  );
$$;

-- Reutiliza el alcance territorial del módulo de áreas: heroe ve todo, los
-- colaboradores ven sus plazas activas y los regionales su región.
create or replace function mantenimiento_privado.instalacion_en_alcance(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select infraestructura_privado.instalacion_en_alcance_areas(p_instalacion_id);
$$;

-- Administrador vigente de una instalación. La instalación guarda una plaza
-- administradora; el ocupante activo de esa plaza es el responsable.
create or replace function mantenimiento_privado.administrador_instalacion(
  p_instalacion_id uuid
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select asignacion.colaborador_id
  from infraestructura.instalaciones_deportivas as instalacion
  join rrhh.plazas as plaza
    on plaza.id = instalacion.administrador_plaza_id
  join rrhh.colaborador_plaza as asignacion
    on asignacion.plaza_id = plaza.id
  join rrhh.colaboradores as colaborador
    on colaborador.id = asignacion.colaborador_id
  where instalacion.id = p_instalacion_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= rrhh.fecha_actual()
    and (asignacion.fecha_fin is null or asignacion.fecha_fin >= rrhh.fecha_actual())
    and coalesce(colaborador.es_activo, true)
    and (
      colaborador.fecha_baja_programada is null
      or colaborador.fecha_baja_programada >= rrhh.fecha_actual()
    )
  order by asignacion.fecha_inicio desc, asignacion.id desc
  limit 1;
$$;

create or replace function mantenimiento_privado.nombre_colaborador(
  p_colaborador_id uuid
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(concat_ws(' ', colaborador.nombres, colaborador.apellidos)), ''),
    'Colaborador'
  )
  from rrhh.colaboradores as colaborador
  where colaborador.id = p_colaborador_id;
$$;

-- Ruta jerárquica de un área, por ejemplo "Gimnasio / Graderíos / Norte".
create or replace function mantenimiento_privado.ruta_area(p_area_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with recursive camino as (
    select area.id, area.area_padre_id, area.nombre::text as ruta, 1 as nivel
    from infraestructura.areas_instalacion as area
    where area.id = p_area_id
    union all
    select padre.id, padre.area_padre_id, padre.nombre || ' / ' || camino.ruta, camino.nivel + 1
    from infraestructura.areas_instalacion as padre
    join camino on camino.area_padre_id = padre.id
    where camino.nivel < 50
  )
  select ruta
  from camino
  order by nivel desc
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Catálogo de trabajos
-- ---------------------------------------------------------------------------

create table if not exists infraestructura.trabajos_mantenimiento (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 2 and 160),
  descripcion text check (descripcion is null or length(descripcion) <= 2000),
  tipo_elemento_id uuid not null
    references infraestructura.tipos_elemento(id) on delete restrict,
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz
);

create unique index if not exists trabajos_mantenimiento_nombre_uidx
  on infraestructura.trabajos_mantenimiento (
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

create index if not exists trabajos_mantenimiento_tipo_idx
  on infraestructura.trabajos_mantenimiento (tipo_elemento_id, es_activo);

-- ---------------------------------------------------------------------------
-- Programaciones
-- ---------------------------------------------------------------------------

create table if not exists infraestructura.programaciones_mantenimiento (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null
    references infraestructura.instalaciones_deportivas(id) on delete restrict,
  trabajo_id uuid not null
    references infraestructura.trabajos_mantenimiento(id) on delete restrict,
  -- Instantáneas históricas: aunque el catálogo cambie, la actividad conserva
  -- el nombre y el tipo de elemento con que fue programada.
  trabajo_nombre text not null,
  tipo_elemento_id uuid not null
    references infraestructura.tipos_elemento(id) on delete restrict,
  tipo_elemento_nombre text not null,
  responsable_id uuid not null
    references rrhh.colaboradores(id) on delete restrict,
  responsable_nombre text not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  observaciones text check (observaciones is null or length(observaciones) <= 3000),
  finalizada boolean not null default false,
  finalizacion_descripcion text,
  finalizacion_evidencia_url text,
  finalizado_por uuid references auth.users(id) on delete restrict,
  finalizado_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  actualizado_por uuid,
  actualizado_at timestamptz,
  constraint programaciones_mantenimiento_fechas_validas
    check (fecha_fin >= fecha_inicio),
  constraint programaciones_mantenimiento_finalizacion_coherente check (
    (
      not finalizada
      and finalizacion_descripcion is null
      and finalizacion_evidencia_url is null
      and finalizado_por is null
      and finalizado_at is null
    )
    or (
      finalizada
      and finalizacion_descripcion is not null
      and finalizacion_evidencia_url is not null
      and finalizado_por is not null
      and finalizado_at is not null
    )
  )
);

create index if not exists programaciones_mantenimiento_instalacion_fechas_idx
  on infraestructura.programaciones_mantenimiento (instalacion_id, fecha_inicio, fecha_fin);

create index if not exists programaciones_mantenimiento_responsable_idx
  on infraestructura.programaciones_mantenimiento (responsable_id, finalizada);

create index if not exists programaciones_mantenimiento_fechas_idx
  on infraestructura.programaciones_mantenimiento (fecha_inicio, fecha_fin);

create table if not exists infraestructura.programacion_areas (
  programacion_id uuid not null
    references infraestructura.programaciones_mantenimiento(id) on delete cascade,
  area_id uuid not null
    references infraestructura.areas_instalacion(id) on delete restrict,
  area_nombre text not null,
  area_ruta text not null,
  primary key (programacion_id, area_id)
);

create index if not exists programacion_areas_area_idx
  on infraestructura.programacion_areas (area_id);

-- ---------------------------------------------------------------------------
-- Auditoría e historial
-- ---------------------------------------------------------------------------

create table if not exists mantenimiento_privado.trabajos_mantenimiento_auditoria (
  id uuid primary key default gen_random_uuid(),
  trabajo_id uuid not null,
  operacion text not null check (operacion in ('crear', 'editar', 'activar', 'desactivar')),
  datos_anteriores jsonb,
  datos_nuevos jsonb not null,
  cambiado_por uuid,
  cambiado_at timestamptz not null default statement_timestamp()
);

create table if not exists mantenimiento_privado.programacion_historial (
  id uuid primary key default gen_random_uuid(),
  programacion_id uuid not null,
  operacion text not null check (operacion in ('crear', 'editar', 'reasignar', 'finalizar')),
  motivo text,
  datos_anteriores jsonb,
  datos_nuevos jsonb not null,
  cambiado_por uuid,
  cambiado_at timestamptz not null default statement_timestamp()
);

create index if not exists programacion_historial_programacion_idx
  on mantenimiento_privado.programacion_historial (programacion_id, cambiado_at desc);

create or replace function mantenimiento_privado.registrar_historial_programacion(
  p_programacion_id uuid,
  p_operacion text,
  p_motivo text,
  p_anteriores jsonb,
  p_nuevos jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into mantenimiento_privado.programacion_historial (
    programacion_id,
    operacion,
    motivo,
    datos_anteriores,
    datos_nuevos,
    cambiado_por
  ) values (
    p_programacion_id,
    p_operacion,
    p_motivo,
    p_anteriores,
    p_nuevos,
    (select auth.uid())
  );
$$;

create or replace function mantenimiento_privado.marcar_metadatos_programacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.actualizado_por := (select auth.uid());
  new.actualizado_at := statement_timestamp();
  return new;
end;
$$;

-- Historial automático para cambios que no pasan por las RPC (por ejemplo, la
-- reasignación por baja de colaborador). Las RPC que construyen su propio
-- historial activan la bandera mantenimiento.omitir_auditoria.
create or replace function mantenimiento_privado.auditar_programacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operacion text;
  v_motivo text;
  v_areas jsonb;
begin
  if coalesce(current_setting('mantenimiento.omitir_auditoria', true), '') = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif new.responsable_id is distinct from old.responsable_id then
    v_operacion := 'reasignar';
    v_motivo := nullif(current_setting('mantenimiento.motivo_reasignacion', true), '');
  elsif coalesce(new.finalizada, false) and not coalesce(old.finalizada, false) then
    v_operacion := 'finalizar';
  else
    v_operacion := 'editar';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'area_id', area.area_id,
        'nombre', area.area_nombre,
        'ruta', area.area_ruta
      )
      order by area.area_ruta
    ),
    '[]'::jsonb
  )
  into v_areas
  from infraestructura.programacion_areas as area
  where area.programacion_id = new.id;

  insert into mantenimiento_privado.programacion_historial (
    programacion_id,
    operacion,
    motivo,
    datos_anteriores,
    datos_nuevos,
    cambiado_por
  ) values (
    new.id,
    v_operacion,
    v_motivo,
    case
      when tg_op = 'UPDATE' then jsonb_build_object('programacion', to_jsonb(old), 'areas', v_areas)
      else null
    end,
    jsonb_build_object('programacion', to_jsonb(new), 'areas', v_areas),
    (select auth.uid())
  );

  return new;
end;
$$;

create or replace function mantenimiento_privado.auditar_trabajo_mantenimiento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operacion text;
begin
  new.actualizado_por := (select auth.uid());
  new.actualizado_at := statement_timestamp();

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif new.es_activo is distinct from old.es_activo then
    v_operacion := case when coalesce(new.es_activo, false) then 'activar' else 'desactivar' end;
  else
    v_operacion := 'editar';
  end if;

  insert into mantenimiento_privado.trabajos_mantenimiento_auditoria (
    trabajo_id,
    operacion,
    datos_anteriores,
    datos_nuevos,
    cambiado_por
  ) values (
    new.id,
    v_operacion,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new),
    (select auth.uid())
  );

  return new;
end;
$$;

drop trigger if exists trabajos_mantenimiento_auditar on infraestructura.trabajos_mantenimiento;
create trigger trabajos_mantenimiento_auditar
before insert or update on infraestructura.trabajos_mantenimiento
for each row execute function mantenimiento_privado.auditar_trabajo_mantenimiento();

drop trigger if exists programaciones_mantenimiento_metadatos on infraestructura.programaciones_mantenimiento;
create trigger programaciones_mantenimiento_metadatos
before insert or update on infraestructura.programaciones_mantenimiento
for each row execute function mantenimiento_privado.marcar_metadatos_programacion();

drop trigger if exists programaciones_mantenimiento_auditar on infraestructura.programaciones_mantenimiento;
create trigger programaciones_mantenimiento_auditar
after insert or update on infraestructura.programaciones_mantenimiento
for each row execute function mantenimiento_privado.auditar_programacion();

-- ---------------------------------------------------------------------------
-- Reasignación automática por baja de colaborador
-- ---------------------------------------------------------------------------

create or replace function mantenimiento_privado.reasignar_programaciones_por_baja()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_programacion record;
  v_admin uuid;
  v_admin_nombre text;
begin
  if not coalesce(old.es_activo, true) or coalesce(new.es_activo, false) then
    return new;
  end if;

  perform set_config(
    'mantenimiento.motivo_reasignacion',
    'Reasignación automática por baja del colaborador',
    true
  );

  for v_programacion in
    select programacion.id, programacion.instalacion_id
    from infraestructura.programaciones_mantenimiento as programacion
    where programacion.responsable_id = new.id
      and not programacion.finalizada
  loop
    v_admin := mantenimiento_privado.administrador_instalacion(v_programacion.instalacion_id);

    if v_admin is not null and v_admin <> new.id then
      v_admin_nombre := mantenimiento_privado.nombre_colaborador(v_admin);

      update infraestructura.programaciones_mantenimiento as programacion
      set responsable_id = v_admin,
          responsable_nombre = v_admin_nombre
      where programacion.id = v_programacion.id;
    end if;
  end loop;

  perform set_config('mantenimiento.motivo_reasignacion', '', true);
  return new;
end;
$$;

drop trigger if exists colaboradores_reasignar_mantenimiento on rrhh.colaboradores;
create trigger colaboradores_reasignar_mantenimiento
after update of es_activo on rrhh.colaboradores
for each row execute function mantenimiento_privado.reasignar_programaciones_por_baja();

-- ---------------------------------------------------------------------------
-- Vistas públicas
-- ---------------------------------------------------------------------------

create or replace view public.vw_mantenimiento_trabajos
with (security_invoker = false)
as
select
  trabajo.id,
  trabajo.nombre,
  trabajo.descripcion,
  trabajo.tipo_elemento_id,
  tipo_elemento.nombre as tipo_elemento,
  subcategoria.id as subcategoria_id,
  subcategoria.nombre as subcategoria,
  categoria.id as categoria_id,
  categoria.codigo as categoria_codigo,
  categoria.nombre as categoria,
  trabajo.es_activo,
  trabajo.created_at,
  trabajo.actualizado_at
from infraestructura.trabajos_mantenimiento as trabajo
join infraestructura.tipos_elemento as tipo_elemento
  on tipo_elemento.id = trabajo.tipo_elemento_id
join infraestructura.subcategorias_elemento as subcategoria
  on subcategoria.id = tipo_elemento.subcategoria_id
join infraestructura.categorias_elemento as categoria
  on categoria.id = subcategoria.categoria_id
where mantenimiento_privado.tiene_permiso_programacion('ver')
   or mantenimiento_privado.tiene_permiso_catalogo('ver');

revoke all on public.vw_mantenimiento_trabajos from public, anon, authenticated;
grant select on public.vw_mantenimiento_trabajos to authenticated;

create or replace view public.vw_mantenimiento_programaciones
with (security_invoker = false)
as
select
  programacion.id,
  programacion.instalacion_id,
  instalacion.nombre as instalacion_nombre,
  region.nombre as region,
  programacion.trabajo_id,
  programacion.trabajo_nombre,
  trabajo.descripcion as trabajo_descripcion,
  programacion.tipo_elemento_id,
  programacion.tipo_elemento_nombre,
  programacion.responsable_id,
  programacion.responsable_nombre,
  programacion.fecha_inicio,
  programacion.fecha_fin,
  programacion.observaciones,
  programacion.finalizada,
  programacion.finalizacion_descripcion,
  programacion.finalizacion_evidencia_url,
  programacion.finalizado_at,
  programacion.created_at,
  programacion.actualizado_at,
  case
    when programacion.finalizada then 'finalizada'
    when (now() at time zone 'America/Guatemala')::date < programacion.fecha_inicio then 'programada'
    when (now() at time zone 'America/Guatemala')::date > programacion.fecha_fin then 'fuera_de_tiempo'
    else 'en_ejecucion'
  end as estado,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'area_id', area.area_id,
        'nombre', area.area_nombre,
        'ruta', area.area_ruta
      )
      order by area.area_ruta
    )
    from infraestructura.programacion_areas as area
    where area.programacion_id = programacion.id
  ), '[]'::jsonb) as areas
from infraestructura.programaciones_mantenimiento as programacion
join infraestructura.instalaciones_deportivas as instalacion
  on instalacion.id = programacion.instalacion_id
left join infraestructura.regiones as region
  on region.id = instalacion.region_id
left join infraestructura.trabajos_mantenimiento as trabajo
  on trabajo.id = programacion.trabajo_id
where mantenimiento_privado.tiene_permiso_programacion('ver')
  and mantenimiento_privado.instalacion_en_alcance(programacion.instalacion_id);

revoke all on public.vw_mantenimiento_programaciones from public, anon, authenticated;
grant select on public.vw_mantenimiento_programaciones to authenticated;

-- ---------------------------------------------------------------------------
-- RPC de consulta
-- ---------------------------------------------------------------------------

create or replace function public.mantenimiento_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_puede_programar boolean := mantenimiento_privado.tiene_permiso_programacion('ver');
  v_puede_catalogo boolean := mantenimiento_privado.tiene_permiso_catalogo('ver');
begin
  if not v_puede_programar and not v_puede_catalogo then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para consultar el módulo de mantenimiento.';
  end if;

  return jsonb_build_object(
    'instalaciones', case
      when v_puede_programar then coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', instalacion.id,
            'nombre', instalacion.nombre,
            'es_activo', coalesce(instalacion.es_activo, true),
            'region', region.nombre,
            'administrador_id', mantenimiento_privado.administrador_instalacion(instalacion.id),
            'administrador_nombre', mantenimiento_privado.nombre_colaborador(
              mantenimiento_privado.administrador_instalacion(instalacion.id)
            )
          )
          order by coalesce(instalacion.es_activo, true) desc, instalacion.nombre
        )
        from infraestructura.instalaciones_deportivas as instalacion
        left join infraestructura.regiones as region on region.id = instalacion.region_id
        where mantenimiento_privado.instalacion_en_alcance(instalacion.id)
      ), '[]'::jsonb)
      else '[]'::jsonb
    end,
    'trabajos', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', trabajo.id,
          'nombre', trabajo.nombre,
          'descripcion', trabajo.descripcion,
          'tipo_elemento_id', trabajo.tipo_elemento_id,
          'tipo_elemento', tipo.nombre,
          'categoria_id', categoria.id,
          'categoria', categoria.nombre,
          'categoria_codigo', categoria.codigo,
          'subcategoria_id', subcategoria.id,
          'subcategoria', subcategoria.nombre,
          'es_activo', trabajo.es_activo,
          'created_at', trabajo.created_at,
          'actualizado_at', trabajo.actualizado_at
        )
        order by trabajo.es_activo desc, trabajo.nombre
      )
      from infraestructura.trabajos_mantenimiento as trabajo
      join infraestructura.tipos_elemento as tipo on tipo.id = trabajo.tipo_elemento_id
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
      join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
    ), '[]'::jsonb),
    'categorias', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', categoria.id,
          'codigo', categoria.codigo,
          'nombre', categoria.nombre,
          'orden', categoria.orden
        )
        order by categoria.orden
      )
      from infraestructura.categorias_elemento as categoria
    ), '[]'::jsonb),
    'subcategorias', coalesce((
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
      join infraestructura.subcategorias_elemento as subcategoria
        on subcategoria.id = tipo.subcategoria_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.mantenimiento_responsables(
  p_instalacion_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid;
begin
  if not mantenimiento_privado.tiene_permiso_programacion('ver') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para consultar responsables de mantenimiento.';
  end if;

  if p_instalacion_id is null
    or not mantenimiento_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a la instalación seleccionada.';
  end if;

  v_admin := mantenimiento_privado.administrador_instalacion(p_instalacion_id);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', colaborador.id,
        'nombre', coalesce(
          nullif(btrim(concat_ws(' ', colaborador.nombres, colaborador.apellidos)), ''),
          'Colaborador'
        ),
        'es_activo', colaborador.es_activo,
        'es_administrador', colaborador.id = v_admin
      )
      order by (colaborador.id = v_admin) desc, colaborador.nombres, colaborador.apellidos
    )
    from public.vw_colaboradores as colaborador
    where colaborador.instalacion_id = p_instalacion_id
      and colaborador.es_activo
  ), '[]'::jsonb);
end;
$$;

create or replace function public.mantenimiento_areas_elegibles(
  p_instalacion_id uuid,
  p_trabajo_id uuid,
  p_programacion_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tipo_elemento_id uuid;
  v_programacion_instalacion_id uuid;
  v_programacion_trabajo_id uuid;
  v_programacion_tipo_id uuid;
  v_resultado jsonb;
begin
  if not mantenimiento_privado.tiene_permiso_programacion('ver') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para consultar áreas elegibles.';
  end if;

  if p_instalacion_id is null
    or not mantenimiento_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a la instalación seleccionada.';
  end if;

  if p_programacion_id is not null then
    select
      programacion.instalacion_id,
      programacion.trabajo_id,
      programacion.tipo_elemento_id
    into
      v_programacion_instalacion_id,
      v_programacion_trabajo_id,
      v_programacion_tipo_id
    from infraestructura.programaciones_mantenimiento as programacion
    where programacion.id = p_programacion_id;

    if not found then
      raise exception using
        errcode = 'P0002',
        message = 'La programación no existe.';
    end if;

    if v_programacion_instalacion_id is distinct from p_instalacion_id
      or not mantenimiento_privado.instalacion_en_alcance(v_programacion_instalacion_id) then
      raise exception using
        errcode = '42501',
        message = 'No tienes acceso a esta programación.';
    end if;
  end if;

  -- Al editar una actividad que conserva su trabajo se usa el tipo de elemento
  -- guardado como instantánea, aunque el catálogo haya cambiado después.
  if p_programacion_id is not null
    and v_programacion_trabajo_id = p_trabajo_id then
    v_tipo_elemento_id := v_programacion_tipo_id;
  else
    select trabajo.tipo_elemento_id
    into v_tipo_elemento_id
    from infraestructura.trabajos_mantenimiento as trabajo
    where trabajo.id = p_trabajo_id;

    if not found then
      raise exception using
        errcode = 'P0002',
        message = 'El trabajo de mantenimiento no existe.';
    end if;
  end if;

  with recursive
  areas_base as (
    select
      area.id,
      area.area_padre_id,
      area.nombre,
      tipo_area.nombre as tipo_area,
      (
        select count(*)::integer
        from infraestructura.area_elementos as elemento
        where elemento.area_id = area.id
          and elemento.es_activo
          and elemento.tipo_elemento_id = v_tipo_elemento_id
      ) as elementos_coincidentes,
      (
        select coalesce(sum(elemento.cantidad), 0)::integer
        from infraestructura.area_elementos as elemento
        where elemento.area_id = area.id
          and elemento.es_activo
          and elemento.tipo_elemento_id = v_tipo_elemento_id
      ) as unidades_coincidentes
    from infraestructura.areas_instalacion as area
    join infraestructura.tipos_area as tipo_area
      on tipo_area.id = area.tipo_area_id
    where area.instalacion_id = p_instalacion_id
      and area.es_activo
  ),
  elegibles as (
    select area.id
    from areas_base as area
    where area.elementos_coincidentes > 0
  ),
  ancestros as (
    select area.id, area.area_padre_id, 1 as profundidad
    from areas_base as area
    join elegibles on elegibles.id = area.id
    union
    select padre.id, padre.area_padre_id, hijo.profundidad + 1
    from areas_base as padre
    join ancestros as hijo on hijo.area_padre_id = padre.id
    where hijo.profundidad < 50
  ),
  visibles as (
    select id from elegibles
    union
    select id from ancestros
  ),
  rutas as (
    select area.id, area.nombre::text as ruta, 1 as profundidad
    from areas_base as area
    where area.area_padre_id is null
    union all
    select hijo.id, rutas.ruta || ' / ' || hijo.nombre, rutas.profundidad + 1
    from areas_base as hijo
    join rutas on rutas.id = hijo.area_padre_id
    where rutas.profundidad < 50
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', area.id,
        'area_padre_id', area.area_padre_id,
        'nombre', area.nombre,
        'tipo_area', area.tipo_area,
        'ruta', ruta.ruta,
        'elementos_coincidentes', area.elementos_coincidentes,
        'unidades_coincidentes', area.unidades_coincidentes,
        'seleccionable', area.elementos_coincidentes > 0
      )
      order by ruta.ruta
    ),
    '[]'::jsonb
  )
  into v_resultado
  from areas_base as area
  join visibles on visibles.id = area.id
  join rutas as ruta on ruta.id = area.id;

  return v_resultado;
end;
$$;

create or replace function public.mantenimiento_programacion_historial(
  p_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_instalacion_id uuid;
begin
  if not mantenimiento_privado.tiene_permiso_programacion('ver') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para consultar el historial de mantenimiento.';
  end if;

  select programacion.instalacion_id
  into v_instalacion_id
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = p_id;

  if v_instalacion_id is null
    or not mantenimiento_privado.instalacion_en_alcance(v_instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a esta programación.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', historial.id,
        'operacion', historial.operacion,
        'motivo', historial.motivo,
        'datos_anteriores', historial.datos_anteriores,
        'datos_nuevos', historial.datos_nuevos,
        'cambiado_por', historial.cambiado_por,
        'cambiado_por_nombre', coalesce(
          nullif(btrim(concat_ws(' ', perfil.nombres, perfil.apellidos)), ''),
          'Sistema'
        ),
        'cambiado_at', historial.cambiado_at
      )
      order by historial.cambiado_at desc, historial.id desc
    )
    from mantenimiento_privado.programacion_historial as historial
    left join public.vw_perfil as perfil on perfil.user_id = historial.cambiado_por
    where historial.programacion_id = p_id
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC de escritura del catálogo
-- ---------------------------------------------------------------------------

create or replace function public.mantenimiento_trabajo_guardar(
  p_datos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_nombre text;
  v_descripcion text;
  v_tipo_elemento_id uuid := nullif(coalesce(p_datos ->> 'tipo_elemento_id', ''), '')::uuid;
  v_es_activo boolean;
  v_actual infraestructura.trabajos_mantenimiento%rowtype;
  v_guardado infraestructura.trabajos_mantenimiento%rowtype;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using
      errcode = '22023',
      message = 'Los datos del trabajo de mantenimiento son obligatorios.';
  end if;

  if not mantenimiento_privado.tiene_permiso_catalogo('editar') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para crear o editar trabajos de mantenimiento.';
  end if;

  v_nombre := nullif(
    regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g'),
    ''
  );

  if v_nombre is null or length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using
      errcode = '22023',
      message = 'El nombre del trabajo debe tener entre 2 y 160 caracteres.';
  end if;

  v_descripcion := nullif(btrim(coalesce(p_datos ->> 'descripcion', '')), '');

  if v_descripcion is not null and length(v_descripcion) > 2000 then
    raise exception using
      errcode = '22023',
      message = 'La descripción no puede exceder 2000 caracteres.';
  end if;

  if v_tipo_elemento_id is null then
    raise exception using
      errcode = '22023',
      message = 'Debes seleccionar un tipo de elemento.';
  end if;

  if v_id is not null then
    select * into v_actual
    from infraestructura.trabajos_mantenimiento as trabajo
    where trabajo.id = v_id
    for update;

    if not found then
      raise exception using
        errcode = 'P0002',
        message = 'El trabajo de mantenimiento no existe.';
    end if;
  end if;

  if v_id is null or v_tipo_elemento_id is distinct from v_actual.tipo_elemento_id then
    if not exists (
      select 1
      from infraestructura.tipos_elemento as tipo
      where tipo.id = v_tipo_elemento_id
        and tipo.es_activo
    ) then
      raise exception using
        errcode = '23514',
        message = 'El tipo de elemento seleccionado no está activo.';
    end if;
  end if;

  if exists (
    select 1
    from infraestructura.trabajos_mantenimiento as trabajo
    where trabajo.id is distinct from v_id
      and lower(regexp_replace(btrim(trabajo.nombre), '[[:space:]]+', ' ', 'g'))
        = lower(v_nombre)
  ) then
    raise exception using
      errcode = '23505',
      message = 'Ya existe un trabajo de mantenimiento con ese nombre.';
  end if;

  if p_datos ? 'es_activo' then
    v_es_activo := coalesce((p_datos ->> 'es_activo')::boolean, true);
  elsif v_id is null then
    v_es_activo := true;
  else
    v_es_activo := v_actual.es_activo;
  end if;

  if v_id is null then
    insert into infraestructura.trabajos_mantenimiento (
      nombre,
      descripcion,
      tipo_elemento_id,
      es_activo
    ) values (
      v_nombre,
      v_descripcion,
      v_tipo_elemento_id,
      v_es_activo
    )
    returning * into v_guardado;
  else
    update infraestructura.trabajos_mantenimiento as trabajo
    set nombre = v_nombre,
        descripcion = v_descripcion,
        tipo_elemento_id = v_tipo_elemento_id,
        es_activo = v_es_activo
    where trabajo.id = v_id
    returning * into v_guardado;
  end if;

  return to_jsonb(v_guardado);
end;
$$;

create or replace function public.mantenimiento_trabajo_cambiar_estado(
  p_id uuid,
  p_es_activo boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual infraestructura.trabajos_mantenimiento%rowtype;
  v_guardado infraestructura.trabajos_mantenimiento%rowtype;
begin
  if not mantenimiento_privado.tiene_permiso_catalogo('eliminar') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para activar o desactivar trabajos de mantenimiento.';
  end if;

  if p_id is null or p_es_activo is null then
    raise exception using
      errcode = '22023',
      message = 'El trabajo y el estado son obligatorios.';
  end if;

  select * into v_actual
  from infraestructura.trabajos_mantenimiento as trabajo
  where trabajo.id = p_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'El trabajo de mantenimiento no existe.';
  end if;

  if v_actual.es_activo = p_es_activo then
    return to_jsonb(v_actual);
  end if;

  update infraestructura.trabajos_mantenimiento as trabajo
  set es_activo = p_es_activo
  where trabajo.id = p_id
  returning * into v_guardado;

  return to_jsonb(v_guardado);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC de escritura de programaciones
-- ---------------------------------------------------------------------------

create or replace function public.mantenimiento_programacion_guardar(
  p_datos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_es_nuevo boolean := nullif(coalesce(p_datos ->> 'id', ''), '') is null;
  v_instalacion_id uuid := nullif(coalesce(p_datos ->> 'instalacion_id', ''), '')::uuid;
  v_trabajo_id uuid := nullif(coalesce(p_datos ->> 'trabajo_id', ''), '')::uuid;
  v_responsable_id uuid := nullif(coalesce(p_datos ->> 'responsable_id', ''), '')::uuid;
  v_fecha_inicio date := nullif(coalesce(p_datos ->> 'fecha_inicio', ''), '')::date;
  v_fecha_fin date := nullif(coalesce(p_datos ->> 'fecha_fin', ''), '')::date;
  v_observaciones text := nullif(btrim(coalesce(p_datos ->> 'observaciones', '')), '');
  v_areas uuid[];
  v_trabajo infraestructura.trabajos_mantenimiento%rowtype;
  v_actual infraestructura.programaciones_mantenimiento%rowtype;
  v_responsable public.vw_colaboradores%rowtype;
  v_conserva_trabajo boolean := false;
  v_trabajo_nombre text;
  v_tipo_elemento_id uuid;
  v_tipo_elemento_nombre text;
  v_responsable_nombre text;
  v_areas_anteriores jsonb := '[]'::jsonb;
  v_areas_nuevas jsonb := '[]'::jsonb;
  v_guardado jsonb;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using
      errcode = '22023',
      message = 'Los datos de la programación son obligatorios.';
  end if;

  if not mantenimiento_privado.tiene_permiso_programacion('editar') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para crear o editar programaciones de mantenimiento.';
  end if;

  if v_instalacion_id is null
    or not mantenimiento_privado.instalacion_en_alcance(v_instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a la instalación seleccionada.';
  end if;

  if not exists (
    select 1
    from infraestructura.instalaciones_deportivas as instalacion
    where instalacion.id = v_instalacion_id
      and coalesce(instalacion.es_activo, true)
  ) then
    raise exception using
      errcode = '23514',
      message = 'La instalación seleccionada no está activa.';
  end if;

  if v_id is not null then
    select * into v_actual
    from infraestructura.programaciones_mantenimiento as programacion
    where programacion.id = v_id
    for update;

    if not found then
      raise exception using
        errcode = 'P0002',
        message = 'La programación no existe.';
    end if;

    if not mantenimiento_privado.instalacion_en_alcance(v_actual.instalacion_id) then
      raise exception using
        errcode = '42501',
        message = 'No tienes acceso a esta programación.';
    end if;

    if v_actual.finalizada then
      raise exception using
        errcode = '23514',
        message = 'Una actividad finalizada no se puede editar.';
    end if;

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'area_id', area.area_id,
          'nombre', area.area_nombre,
          'ruta', area.area_ruta
        )
        order by area.area_ruta
      ),
      '[]'::jsonb
    )
    into v_areas_anteriores
    from infraestructura.programacion_areas as area
    where area.programacion_id = v_id;

    v_conserva_trabajo := v_trabajo_id = v_actual.trabajo_id;
  end if;

  select * into v_trabajo
  from infraestructura.trabajos_mantenimiento as trabajo
  where trabajo.id = v_trabajo_id;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'El trabajo de mantenimiento no existe.';
  end if;

  -- Si la actividad conserva su trabajo, mantiene las instantáneas históricas
  -- y puede seguir editándose aunque el trabajo se haya desactivado. Si cambia
  -- de trabajo, se exige un trabajo activo y se refrescan las instantáneas.
  if v_conserva_trabajo then
    v_tipo_elemento_id := v_actual.tipo_elemento_id;
    v_trabajo_nombre := v_actual.trabajo_nombre;
    v_tipo_elemento_nombre := v_actual.tipo_elemento_nombre;
  else
    if not v_trabajo.es_activo then
      raise exception using
        errcode = '23514',
        message = 'El trabajo de mantenimiento no está activo.';
    end if;

    v_tipo_elemento_id := v_trabajo.tipo_elemento_id;
    v_trabajo_nombre := v_trabajo.nombre;

    select tipo.nombre
    into v_tipo_elemento_nombre
    from infraestructura.tipos_elemento as tipo
    where tipo.id = v_trabajo.tipo_elemento_id;
  end if;

  if v_fecha_inicio is null or v_fecha_fin is null then
    raise exception using
      errcode = '22023',
      message = 'Las fechas de inicio y finalización son obligatorias.';
  end if;

  if v_fecha_fin < v_fecha_inicio then
    raise exception using
      errcode = '22023',
      message = 'La fecha de finalización debe ser igual o posterior a la fecha de inicio.';
  end if;

  select * into v_responsable
  from public.vw_colaboradores as colaborador
  where colaborador.id = v_responsable_id
    and colaborador.instalacion_id = v_instalacion_id
    and colaborador.es_activo;

  if not found then
    raise exception using
      errcode = '22023',
      message = 'El responsable debe pertenecer a la instalación y estar activo.';
  end if;

  select coalesce(array_agg(distinct areas.valor::uuid), array[]::uuid[])
  into v_areas
  from jsonb_array_elements_text(
    case
      when jsonb_typeof(p_datos -> 'areas_ids') = 'array'
        then p_datos -> 'areas_ids'
      else '[]'::jsonb
    end
  ) as areas(valor);

  if coalesce(array_length(v_areas, 1), 0) = 0 then
    raise exception using
      errcode = '22023',
      message = 'Debes seleccionar al menos un área.';
  end if;

  if exists (
    select 1
    from unnest(v_areas) as areas(area_id)
    left join infraestructura.areas_instalacion as area on area.id = areas.area_id
    where area.id is null
      or area.instalacion_id is distinct from v_instalacion_id
      or not area.es_activo
  ) then
    raise exception using
      errcode = '22023',
      message = 'Todas las áreas deben estar activas y pertenecer a la instalación.';
  end if;

  if exists (
    select 1
    from unnest(v_areas) as areas(area_id)
    where not exists (
      select 1
      from infraestructura.area_elementos as elemento
      where elemento.area_id = areas.area_id
        and elemento.es_activo
        and elemento.tipo_elemento_id = v_tipo_elemento_id
    )
  ) then
    raise exception using
      errcode = '23514',
      message = 'Cada área debe tener al menos un elemento activo del tipo asociado al trabajo.';
  end if;

  v_responsable_nombre := coalesce(
    nullif(btrim(concat_ws(' ', v_responsable.nombres, v_responsable.apellidos)), ''),
    'Responsable'
  );

  perform set_config('mantenimiento.omitir_auditoria', 'on', true);

  if v_es_nuevo then
    insert into infraestructura.programaciones_mantenimiento (
      instalacion_id,
      trabajo_id,
      trabajo_nombre,
      tipo_elemento_id,
      tipo_elemento_nombre,
      responsable_id,
      responsable_nombre,
      fecha_inicio,
      fecha_fin,
      observaciones
    ) values (
      v_instalacion_id,
      v_trabajo_id,
      v_trabajo_nombre,
      v_tipo_elemento_id,
      v_tipo_elemento_nombre,
      v_responsable_id,
      v_responsable_nombre,
      v_fecha_inicio,
      v_fecha_fin,
      v_observaciones
    )
    returning id into v_id;
  else
    update infraestructura.programaciones_mantenimiento as programacion
    set instalacion_id = v_instalacion_id,
        trabajo_id = v_trabajo_id,
        trabajo_nombre = v_trabajo_nombre,
        tipo_elemento_id = v_tipo_elemento_id,
        tipo_elemento_nombre = v_tipo_elemento_nombre,
        responsable_id = v_responsable_id,
        responsable_nombre = v_responsable_nombre,
        fecha_inicio = v_fecha_inicio,
        fecha_fin = v_fecha_fin,
        observaciones = v_observaciones
    where programacion.id = v_id;
  end if;

  delete from infraestructura.programacion_areas as area
  where area.programacion_id = v_id;

  insert into infraestructura.programacion_areas (
    programacion_id,
    area_id,
    area_nombre,
    area_ruta
  )
  select
    v_id,
    area.id,
    area.nombre,
    mantenimiento_privado.ruta_area(area.id)
  from infraestructura.areas_instalacion as area
  where area.id = any(v_areas);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'area_id', area.area_id,
        'nombre', area.area_nombre,
        'ruta', area.area_ruta
      )
      order by area.area_ruta
    ),
    '[]'::jsonb
  )
  into v_areas_nuevas
  from infraestructura.programacion_areas as area
  where area.programacion_id = v_id;

  select to_jsonb(programacion)
  into v_guardado
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = v_id;

  perform mantenimiento_privado.registrar_historial_programacion(
    v_id,
    case when v_es_nuevo then 'crear' else 'editar' end,
    null,
    case
      when v_es_nuevo then null
      else jsonb_build_object('programacion', to_jsonb(v_actual), 'areas', v_areas_anteriores)
    end,
    jsonb_build_object('programacion', v_guardado, 'areas', v_areas_nuevas)
  );

  perform set_config('mantenimiento.omitir_auditoria', 'off', true);

  return jsonb_build_object(
    'id', v_id,
    'programacion', v_guardado,
    'areas', v_areas_nuevas
  );
end;
$$;

create or replace function public.mantenimiento_programacion_finalizar(
  p_id uuid,
  p_descripcion text,
  p_evidencia_url text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_descripcion text := nullif(btrim(coalesce(p_descripcion, '')), '');
  v_evidencia_url text := nullif(btrim(coalesce(p_evidencia_url, '')), '');
  v_actual infraestructura.programaciones_mantenimiento%rowtype;
  v_guardado jsonb;
begin
  if not mantenimiento_privado.tiene_permiso_programacion('editar') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para finalizar actividades de mantenimiento.';
  end if;

  select * into v_actual
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = p_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'La programación no existe.';
  end if;

  if not mantenimiento_privado.instalacion_en_alcance(v_actual.instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a esta programación.';
  end if;

  if v_actual.finalizada then
    raise exception using
      errcode = '23514',
      message = 'La actividad ya está finalizada.';
  end if;

  if v_descripcion is null or length(v_descripcion) > 3000 then
    raise exception using
      errcode = '22023',
      message = 'La descripción del trabajo realizado es obligatoria y no puede exceder 3000 caracteres.';
  end if;

  if v_evidencia_url is null
    or v_evidencia_url !~* '^https://([a-z0-9-]+\.)*(1drv\.ms|onedrive\.live\.com|sharepoint\.com)(/|$)' then
    raise exception using
      errcode = '22023',
      message = 'El enlace de evidencia debe ser una URL válida de OneDrive.';
  end if;

  perform set_config('mantenimiento.omitir_auditoria', 'on', true);

  update infraestructura.programaciones_mantenimiento as programacion
  set finalizada = true,
      finalizacion_descripcion = v_descripcion,
      finalizacion_evidencia_url = v_evidencia_url,
      finalizado_por = (select auth.uid()),
      finalizado_at = statement_timestamp()
  where programacion.id = p_id;

  select to_jsonb(programacion)
  into v_guardado
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = p_id;

  perform mantenimiento_privado.registrar_historial_programacion(
    p_id,
    'finalizar',
    null,
    jsonb_build_object('programacion', to_jsonb(v_actual)),
    jsonb_build_object('programacion', v_guardado)
  );

  perform set_config('mantenimiento.omitir_auditoria', 'off', true);

  return v_guardado;
end;
$$;

create or replace function public.mantenimiento_programacion_cambiar_responsable(
  p_id uuid,
  p_responsable_id uuid,
  p_motivo text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual infraestructura.programaciones_mantenimiento%rowtype;
  v_responsable public.vw_colaboradores%rowtype;
  v_responsable_nombre text;
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_guardado jsonb;
begin
  if not mantenimiento_privado.tiene_permiso_programacion('editar') then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para cambiar responsables de mantenimiento.';
  end if;

  select * into v_actual
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = p_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'La programación no existe.';
  end if;

  if not mantenimiento_privado.instalacion_en_alcance(v_actual.instalacion_id) then
    raise exception using
      errcode = '42501',
      message = 'No tienes acceso a esta programación.';
  end if;

  if v_actual.finalizada then
    raise exception using
      errcode = '23514',
      message = 'Una actividad finalizada no se puede reasignar.';
  end if;

  if v_responsable_id is null then
    raise exception using
      errcode = '22023',
      message = 'Debes seleccionar un responsable.';
  end if;

  select * into v_responsable
  from public.vw_colaboradores as colaborador
  where colaborador.id = p_responsable_id
    and colaborador.instalacion_id = v_actual.instalacion_id
    and colaborador.es_activo;

  if not found then
    raise exception using
      errcode = '22023',
      message = 'El responsable debe pertenecer a la instalación y estar activo.';
  end if;

  if v_responsable_id = v_actual.responsable_id then
    return to_jsonb(v_actual);
  end if;

  v_responsable_nombre := coalesce(
    nullif(btrim(concat_ws(' ', v_responsable.nombres, v_responsable.apellidos)), ''),
    'Responsable'
  );

  perform set_config('mantenimiento.omitir_auditoria', 'on', true);

  update infraestructura.programaciones_mantenimiento as programacion
  set responsable_id = v_responsable_id,
      responsable_nombre = v_responsable_nombre
  where programacion.id = p_id;

  select to_jsonb(programacion)
  into v_guardado
  from infraestructura.programaciones_mantenimiento as programacion
  where programacion.id = p_id;

  perform mantenimiento_privado.registrar_historial_programacion(
    p_id,
    'reasignar',
    v_motivo,
    jsonb_build_object('programacion', to_jsonb(v_actual)),
    jsonb_build_object('programacion', v_guardado)
  );

  perform set_config('mantenimiento.omitir_auditoria', 'off', true);

  return v_guardado;
end;
$$;

-- ---------------------------------------------------------------------------
-- Seguridad y privilegios
-- ---------------------------------------------------------------------------

alter table infraestructura.trabajos_mantenimiento enable row level security;
alter table infraestructura.programaciones_mantenimiento enable row level security;
alter table infraestructura.programacion_areas enable row level security;
alter table mantenimiento_privado.trabajos_mantenimiento_auditoria enable row level security;
alter table mantenimiento_privado.programacion_historial enable row level security;

revoke all on table infraestructura.trabajos_mantenimiento,
  infraestructura.programaciones_mantenimiento,
  infraestructura.programacion_areas
from public, anon, authenticated;

revoke all on table mantenimiento_privado.trabajos_mantenimiento_auditoria,
  mantenimiento_privado.programacion_historial
from public, anon, authenticated;

revoke all on function mantenimiento_privado.tiene_permiso(text, text) from public, anon;
revoke all on function mantenimiento_privado.tiene_permiso_programacion(text) from public, anon;
revoke all on function mantenimiento_privado.tiene_permiso_catalogo(text) from public, anon;
revoke all on function mantenimiento_privado.instalacion_en_alcance(uuid) from public, anon;
revoke all on function mantenimiento_privado.administrador_instalacion(uuid) from public, anon;
revoke all on function mantenimiento_privado.nombre_colaborador(uuid) from public, anon;
revoke all on function mantenimiento_privado.ruta_area(uuid) from public, anon;
revoke all on function mantenimiento_privado.registrar_historial_programacion(uuid, text, text, jsonb, jsonb) from public, anon;
revoke all on function mantenimiento_privado.marcar_metadatos_programacion() from public, anon, authenticated;
revoke all on function mantenimiento_privado.auditar_programacion() from public, anon, authenticated;
revoke all on function mantenimiento_privado.auditar_trabajo_mantenimiento() from public, anon, authenticated;
revoke all on function mantenimiento_privado.reasignar_programaciones_por_baja() from public, anon, authenticated;

grant execute on function mantenimiento_privado.tiene_permiso(text, text) to authenticated;
grant execute on function mantenimiento_privado.tiene_permiso_programacion(text) to authenticated;
grant execute on function mantenimiento_privado.tiene_permiso_catalogo(text) to authenticated;
grant execute on function mantenimiento_privado.instalacion_en_alcance(uuid) to authenticated;
grant execute on function mantenimiento_privado.administrador_instalacion(uuid) to authenticated;
grant execute on function mantenimiento_privado.nombre_colaborador(uuid) to authenticated;
grant execute on function mantenimiento_privado.ruta_area(uuid) to authenticated;

revoke all on function public.mantenimiento_catalogos() from public, anon;
revoke all on function public.mantenimiento_responsables(uuid) from public, anon;
revoke all on function public.mantenimiento_areas_elegibles(uuid, uuid, uuid) from public, anon;
revoke all on function public.mantenimiento_programacion_historial(uuid) from public, anon;
revoke all on function public.mantenimiento_trabajo_guardar(jsonb) from public, anon;
revoke all on function public.mantenimiento_trabajo_cambiar_estado(uuid, boolean) from public, anon;
revoke all on function public.mantenimiento_programacion_guardar(jsonb) from public, anon;
revoke all on function public.mantenimiento_programacion_finalizar(uuid, text, text) from public, anon;
revoke all on function public.mantenimiento_programacion_cambiar_responsable(uuid, uuid, text) from public, anon;

grant execute on function public.mantenimiento_catalogos() to authenticated;
grant execute on function public.mantenimiento_responsables(uuid) to authenticated;
grant execute on function public.mantenimiento_areas_elegibles(uuid, uuid, uuid) to authenticated;
grant execute on function public.mantenimiento_programacion_historial(uuid) to authenticated;
grant execute on function public.mantenimiento_trabajo_guardar(jsonb) to authenticated;
grant execute on function public.mantenimiento_trabajo_cambiar_estado(uuid, boolean) to authenticated;
grant execute on function public.mantenimiento_programacion_guardar(jsonb) to authenticated;
grant execute on function public.mantenimiento_programacion_finalizar(uuid, text, text) to authenticated;
grant execute on function public.mantenimiento_programacion_cambiar_responsable(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';

commit;

begin;

create schema if not exists acceso_privado;
revoke all on schema acceso_privado from public, anon, authenticated;

-- Fuente canónica de alcance por instalación.
-- Decisiones:
-- 1) "Administra" = infraestructura.instalaciones_deportivas.administrador_plaza_id
--    (plaza activa del usuario con asignación vigente).
-- 2) Asistente/auxiliar se determina por rol.
-- 3) Solo instalaciones activas.
-- 4) Catálogos globales por permiso quedan fuera de este alcance (no se modifican).
-- 5) Se reemplaza acceso global por Palacio/coordinador; Oficinas centrales ve todo.
-- Nota: se conserva "heroe" como superusuario global existente.

create or replace function acceso_privado.normalizar_texto(p_valor text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(
    translate(lower(btrim(coalesce(p_valor, ''))), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun'),
    ''
  );
$$;

create or replace function acceso_privado.es_rol_asistente_auxiliar(p_rol text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(acceso_privado.normalizar_texto(p_rol), '') in ('asistente', 'auxiliar')
      or acceso_privado.normalizar_texto(p_rol) like '%asistente%'
      or acceso_privado.normalizar_texto(p_rol) like '%auxiliar%';
$$;

create or replace function acceso_privado.asignaciones_activas_usuario(p_user_id uuid default auth.uid())
returns table (
  plaza_id uuid,
  instalacion_id uuid,
  region_id uuid,
  region_nombre text,
  es_regional boolean,
  plaza_jefe_id uuid,
  rol text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plaza.id as plaza_id,
    plaza.instalacion_id,
    instalacion.region_id,
    region.nombre as region_nombre,
    coalesce(plaza.es_regional, false) as es_regional,
    plaza.plaza_jefe_id,
    rol.rol
  from autorizacion.perfil as perfil
  join autorizacion.roles as rol on rol.id = perfil.rol_id
  join rrhh.colaborador_plaza as asignacion
    on asignacion.colaborador_id = perfil.colaborador_id
   and asignacion.cancelada_en is null
   and asignacion.fecha_inicio <= rrhh.fecha_actual()
   and (
     asignacion.fecha_fin is null
     or asignacion.fecha_fin >= rrhh.fecha_actual()
   )
  join rrhh.plazas as plaza
    on plaza.id = asignacion.plaza_id
   and plaza.es_activo
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.id = plaza.instalacion_id
  left join infraestructura.regiones as region
    on region.id = instalacion.region_id
  where perfil.user_id = p_user_id;
$$;

create or replace function acceso_privado.usuario_es_global(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from acceso_privado.asignaciones_activas_usuario(p_user_id) as asignacion
    where lower(btrim(coalesce(asignacion.rol, ''))) = 'heroe'
       or acceso_privado.normalizar_texto(asignacion.region_nombre) = 'oficinas centrales'
  ), false);
$$;

create or replace function acceso_privado.instalaciones_administradas_ids(p_user_id uuid default auth.uid())
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct instalacion.id
  from acceso_privado.asignaciones_activas_usuario(p_user_id) as asignacion
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.administrador_plaza_id = asignacion.plaza_id
  where instalacion.es_activo = true;
$$;

create or replace function acceso_privado.instalaciones_jefe_inmediato_ids(p_user_id uuid default auth.uid())
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct instalacion.id
  from acceso_privado.asignaciones_activas_usuario(p_user_id) as asignacion
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.administrador_plaza_id = asignacion.plaza_jefe_id
  join rrhh.plazas as plaza_jefe
    on plaza_jefe.id = asignacion.plaza_jefe_id
   and plaza_jefe.es_activo
  where asignacion.plaza_jefe_id is not null
    and instalacion.es_activo = true
    and acceso_privado.es_rol_asistente_auxiliar(asignacion.rol);
$$;

create or replace function acceso_privado.instalaciones_visibles_ids(p_user_id uuid default auth.uid())
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  -- 1) Oficinas centrales (o heroe) => todas las instalaciones activas.
  select instalacion.id
  from infraestructura.instalaciones_deportivas as instalacion
  where instalacion.es_activo = true
    and acceso_privado.usuario_es_global(p_user_id)

  union

  -- 2) Regional => instalaciones activas de su(s) región(es) activa(s).
  select destino.id
  from acceso_privado.asignaciones_activas_usuario(p_user_id) as asignacion
  join infraestructura.instalaciones_deportivas as destino
    on destino.region_id = asignacion.region_id
  where destino.es_activo = true
    and asignacion.es_regional = true
    and asignacion.region_id is not null
    and not acceso_privado.usuario_es_global(p_user_id)

  union

  -- 3) No OC/no regional => instalaciones que administra (administrador_plaza_id).
  select administrada.id
  from acceso_privado.instalaciones_administradas_ids(p_user_id) as administrada(id)
  where not acceso_privado.usuario_es_global(p_user_id)
    and not exists (
      select 1
      from acceso_privado.asignaciones_activas_usuario(p_user_id) as a
      where a.es_regional = true
    )

  union

  -- 4) Asistente/auxiliar sin instalaciones administradas => las del jefe inmediato.
  select jefe.id
  from acceso_privado.instalaciones_jefe_inmediato_ids(p_user_id) as jefe(id)
  where not acceso_privado.usuario_es_global(p_user_id)
    and not exists (
      select 1
      from acceso_privado.asignaciones_activas_usuario(p_user_id) as a
      where a.es_regional = true
    )
    and not exists (
      select 1
      from acceso_privado.instalaciones_administradas_ids(p_user_id)
    );
$$;

create or replace function acceso_privado.instalacion_en_alcance(
  p_instalacion_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as instalacion
      where instalacion.id = p_instalacion_id
        and instalacion.es_activo = true
    )
    and exists (
      select 1
      from acceso_privado.instalaciones_visibles_ids(p_user_id) as visible(id)
      where visible.id = p_instalacion_id
    );
$$;

revoke all on function acceso_privado.normalizar_texto(text) from public, anon, authenticated;
revoke all on function acceso_privado.es_rol_asistente_auxiliar(text) from public, anon, authenticated;
revoke all on function acceso_privado.asignaciones_activas_usuario(uuid) from public, anon, authenticated;
revoke all on function acceso_privado.usuario_es_global(uuid) from public, anon, authenticated;
revoke all on function acceso_privado.instalaciones_administradas_ids(uuid) from public, anon, authenticated;
revoke all on function acceso_privado.instalaciones_jefe_inmediato_ids(uuid) from public, anon, authenticated;
revoke all on function acceso_privado.instalaciones_visibles_ids(uuid) from public, anon, authenticated;
revoke all on function acceso_privado.instalacion_en_alcance(uuid, uuid) from public, anon, authenticated;

grant execute on function acceso_privado.instalacion_en_alcance(uuid, uuid) to authenticated;
grant execute on function acceso_privado.instalaciones_visibles_ids(uuid) to authenticated;

-- Wrappers de compatibilidad (dominios existentes delegan a la fuente canónica).

create or replace function control_ingresos.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

create or replace function eventos_privado.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

create or replace function inventario.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

create or replace function infraestructura_privado.instalacion_en_alcance_areas(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

create or replace function trabajos_privado.tiene_alcance_global()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.usuario_es_global(auth.uid());
$$;

create or replace function trabajos_privado.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

create or replace function mantenimiento_privado.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select acceso_privado.instalacion_en_alcance(p_instalacion_id, auth.uid());
$$;

-- RPC pública de conveniencia para listas de instalaciones visibles (scopeadas).
-- No reemplaza permisos de página; el consumidor debe seguir validando su permiso.
create or replace function public.instalaciones_visibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    instalacion.id,
    instalacion.nombre as nombre_instalacion,
    region.nombre as region
  from infraestructura.instalaciones_deportivas as instalacion
  left join infraestructura.regiones as region on region.id = instalacion.region_id
  where instalacion.es_activo = true
    and acceso_privado.instalacion_en_alcance(instalacion.id, auth.uid())
  order by region.nombre nulls last, instalacion.nombre;
$$;

revoke all on function public.instalaciones_visibles() from public, anon;
grant execute on function public.instalaciones_visibles() to authenticated;

-- Mantener grants de wrappers existentes (idempotente / defensivo).
revoke all on function control_ingresos.instalacion_en_alcance(uuid) from public, anon;
grant execute on function control_ingresos.instalacion_en_alcance(uuid) to authenticated;

revoke all on function eventos_privado.instalacion_en_alcance(uuid) from public, anon;
grant execute on function eventos_privado.instalacion_en_alcance(uuid) to authenticated;

revoke all on function inventario.instalacion_en_alcance(uuid) from public, anon;
grant execute on function inventario.instalacion_en_alcance(uuid) to authenticated;

revoke all on function infraestructura_privado.instalacion_en_alcance_areas(uuid) from public, anon;
grant execute on function infraestructura_privado.instalacion_en_alcance_areas(uuid) to authenticated;

revoke all on function trabajos_privado.tiene_alcance_global() from public, anon;
grant execute on function trabajos_privado.tiene_alcance_global() to authenticated;

revoke all on function trabajos_privado.instalacion_en_alcance(uuid) from public, anon;
grant execute on function trabajos_privado.instalacion_en_alcance(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;

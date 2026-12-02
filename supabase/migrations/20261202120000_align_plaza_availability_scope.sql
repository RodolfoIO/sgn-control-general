-- Alinea el alcance de las plazas que ofrece el expediente del colaborador con
-- la página de plazas. Quien puede gestionar asignaciones (los mismos permisos
-- que habilitan el diálogo Asignar/Cambiar plaza) ve todas las plazas, igual
-- que en `vw_plazas`; el resto conserva el filtro por instalación/región.
--
-- La página de plazas filtra el selector de instalaciones con
-- `getFacilitiesAvailableToUser`, que también usa el diálogo de asignación, así
-- que ambos flujos quedan con la misma visibilidad.

begin;

create or replace function rrhh.plaza_en_alcance(p_plaza_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(rrhh.puede_gestionar_asignaciones_plaza(), false)
    or coalesce((
      with actor as (
        select
          lower(coalesce(perfil.rol, '')) as rol,
          perfil.instalacion::text as instalacion_id,
          lower(coalesce(perfil.instalacion, '')) as instalacion_nombre,
          lower(coalesce(perfil.region, '')) as region,
          coalesce(perfil.es_regional, false) as es_regional
        from public.vw_perfil as perfil
        where perfil.user_id = (select auth.uid())
        limit 1
      ),
      destino as (
        select
          plaza.id,
          plaza.es_activo,
          plaza.es_regional,
          instalacion.id as instalacion_id,
          lower(coalesce(instalacion.nombre, '')) as instalacion_nombre,
          lower(coalesce(region.nombre, '')) as region
        from rrhh.plazas as plaza
        join infraestructura.instalaciones_deportivas as instalacion
          on instalacion.id = plaza.instalacion_id
        left join infraestructura.regiones as region
          on region.id = instalacion.region_id
        where plaza.id = p_plaza_id
      )
      select exists (
        select 1
        from actor
        cross join destino
        where (
            actor.rol = 'heroe'
            or actor.rol like '%coordinador%'
            or actor.instalacion_nombre = 'palacio de los deportes'
            or actor.instalacion_id = destino.instalacion_id::text
            or actor.instalacion_nombre = destino.instalacion_nombre
            or (
              (actor.es_regional or actor.rol like '%director regional%')
              and actor.region <> ''
              and actor.region = destino.region
            )
          )
          and (
            not destino.es_regional
            or actor.rol = 'heroe'
            or actor.rol like '%director%'
            or actor.instalacion_nombre = 'palacio de los deportes'
          )
      )
    ), false);
$function$;

revoke all on function rrhh.plaza_en_alcance(uuid) from public, anon;
grant execute on function rrhh.plaza_en_alcance(uuid) to authenticated;

commit;

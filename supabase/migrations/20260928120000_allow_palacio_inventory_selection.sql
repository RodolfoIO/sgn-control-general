-- Palacio de los Deportes funciona como instalación central de Inventario.
-- Los usuarios con permisos de Inventario pueden seleccionarla sin obtener
-- acceso a ninguna otra instalación fuera de su alcance territorial.
create or replace function inventario.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null and (
    exists (
      select 1
      from infraestructura.instalaciones_deportivas as objetivo
      where objetivo.id = p_instalacion_id
        and lower(btrim(coalesce(objetivo.nombre, ''))) = 'palacio de los deportes'
    )
    or inventario.usuario_tiene_acceso_global()
    or exists (
      select 1
      from autorizacion.perfil as perfil
      join lateral (
        select plaza.instalacion_id, plaza.es_regional, instalacion.region_id
        from rrhh.colaborador_plaza as asignacion
        join rrhh.plazas as plaza on plaza.id = asignacion.plaza_id
        join infraestructura.instalaciones_deportivas as instalacion
          on instalacion.id = plaza.instalacion_id
        where asignacion.colaborador_id = perfil.colaborador_id
          and asignacion.fecha_fin is null
          and plaza.es_activo
        order by asignacion.fecha_inicio desc nulls last, asignacion.id desc
        limit 1
      ) as asignacion_actual on true
      left join infraestructura.instalaciones_deportivas as objetivo
        on objetivo.id = p_instalacion_id
      where perfil.user_id = auth.uid()
        and (
          asignacion_actual.instalacion_id = p_instalacion_id
          or (
            asignacion_actual.es_regional
            and asignacion_actual.region_id is not null
            and asignacion_actual.region_id = objetivo.region_id
          )
        )
    )
  );
$$;

revoke all on function inventario.instalacion_en_alcance(uuid) from public, anon;
grant execute on function inventario.instalacion_en_alcance(uuid) to authenticated;

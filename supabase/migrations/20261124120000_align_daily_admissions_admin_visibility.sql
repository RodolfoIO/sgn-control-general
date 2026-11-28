begin;

-- Alinea la visualización de ingresos diarios con el cronograma de visitas:
-- los administradores pueden consultar reportes sin modificar la regla que
-- habilita creación, edición o eliminación.
create or replace function control_ingresos.puede_ver()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select control_ingresos.tiene_permiso('ver')
    or coalesce(exists (
      select 1
      from autorizacion.perfil as perfil
      join autorizacion.roles as rol on rol.id = perfil.rol_id
      where perfil.user_id = (select auth.uid())
        and lower(btrim(rol.rol)) = 'admin'
    ), false);
$$;

create or replace function control_ingresos.instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select instalacion.id, instalacion.nombre, region.nombre
  from infraestructura.instalaciones_deportivas as instalacion
  left join infraestructura.regiones as region on region.id = instalacion.region_id
  where instalacion.es_activo
    and control_ingresos.puede_ver()
    and control_ingresos.instalacion_en_alcance(instalacion.id)
  order by region.nombre nulls last, instalacion.nombre;
$$;

drop policy if exists ingresos_diarios_select on ingresos.ingresos_diarios;
create policy ingresos_diarios_select on ingresos.ingresos_diarios
  for select to authenticated
  using (
    (select control_ingresos.puede_ver())
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

revoke all on function control_ingresos.puede_ver()
  from public, anon;
revoke all on function control_ingresos.instalaciones_disponibles()
  from public, anon;
grant execute on function control_ingresos.puede_ver()
  to authenticated;
grant execute on function control_ingresos.instalaciones_disponibles()
  to authenticated;

revoke all on function control_ingresos.tiene_permiso(text)
  from public, anon;
grant execute on function control_ingresos.tiene_permiso(text)
  to authenticated;

commit;

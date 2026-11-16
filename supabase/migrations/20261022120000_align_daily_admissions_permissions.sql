begin;

drop policy if exists ingresos_diarios_insert on ingresos.ingresos_diarios;
create policy ingresos_diarios_insert on ingresos.ingresos_diarios
  for insert to authenticated
  with check (
    (
      (select control_ingresos.tiene_permiso('ver'))
      or (select control_ingresos.tiene_permiso('editar'))
      or (select control_ingresos.tiene_permiso('eliminar'))
    )
    and control_ingresos.instalacion_en_alcance(instalacion_id)
    and registrado_por = (select auth.uid())
    and actualizado_por = (select auth.uid())
  );

drop policy if exists ingresos_diarios_update on ingresos.ingresos_diarios;
create policy ingresos_diarios_update on ingresos.ingresos_diarios
  for update to authenticated
  using (
    (
      (select control_ingresos.tiene_permiso('editar'))
      or (select control_ingresos.tiene_permiso('eliminar'))
    )
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  )
  with check (
    (
      (select control_ingresos.tiene_permiso('editar'))
      or (select control_ingresos.tiene_permiso('eliminar'))
    )
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

commit;

begin;

drop policy if exists ingresos_diarios_update on ingresos.ingresos_diarios;

create policy ingresos_diarios_update on ingresos.ingresos_diarios
  for update to authenticated
  using (
    (select control_ingresos.tiene_permiso('eliminar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  )
  with check (
    (select control_ingresos.tiene_permiso('eliminar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

commit;

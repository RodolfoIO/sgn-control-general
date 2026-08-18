-- Permite eliminar únicamente datos de visitas pertenecientes al colaborador
-- asociado al usuario autenticado. RLS debe permanecer activo en estas tablas.

grant usage on schema visitas to authenticated;
grant delete on table visitas.reportes, visitas.informe_instalaciones to authenticated;

create policy "delete_own_visit_reports"
on visitas.reportes
for delete
to authenticated
using (
  exists (
    select 1
    from visitas.informe_instalaciones as instalacion
    join visitas.informes as informe on informe.id = instalacion.informe_id
    join public.vw_perfil as perfil
      on perfil.colaborador_id = informe.colaborador_id
    where instalacion.id = reportes.informe_instalacion_id
      and perfil.user_id = auth.uid()
  )
);

create policy "delete_own_visit_facilities"
on visitas.informe_instalaciones
for delete
to authenticated
using (
  exists (
    select 1
    from visitas.informes as informe
    join public.vw_perfil as perfil
      on perfil.colaborador_id = informe.colaborador_id
    where informe.id = informe_instalaciones.informe_id
      and perfil.user_id = auth.uid()
  )
);

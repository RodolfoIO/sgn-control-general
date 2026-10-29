-- Expose the editable plaza fields in the existing list view.
create or replace view public.vw_plazas as
select
  p.id,
  c.nombres,
  c.apellidos,
  r.nombre as puesto,
  i.nombre as instalacion,
  i.id as instalacion_id,
  rg.nombre as region,
  p.es_activo,
  p.puesto_id,
  p.plaza_jefe_id,
  p.es_regional
from rrhh.plazas p
left join rrhh.colaborador_plaza cp
  on cp.plaza_id = p.id and cp.fecha_fin is null
left join rrhh.colaboradores c on c.id = cp.colaborador_id
join rrhh.puestos r on r.id = p.puesto_id
join infraestructura.instalaciones_deportivas i on i.id = p.instalacion_id
join infraestructura.regiones rg on rg.id = i.region_id;

grant update (puesto_id, plaza_jefe_id, es_regional) on rrhh.plazas to authenticated;

drop policy if exists "edit_job_positions_by_edit_permission"
on rrhh.plazas;

create policy "edit_job_positions_by_edit_permission"
on rrhh.plazas
for update
to authenticated
using (
  es_activo = true
  and exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = auth.uid()
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = 'plazas'
            and acceso.permiso_editar = true
        )
      )
  )
)
with check (
  es_activo = true
  and exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = auth.uid()
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = 'plazas'
            and acceso.permiso_editar = true
        )
      )
  )
);

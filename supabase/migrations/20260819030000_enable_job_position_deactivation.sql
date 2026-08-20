-- PostgREST necesita poder seleccionar la fila para resolver un UPDATE con
-- filtros y devolverla mediante RETURNING. El grant por sí solo no evita que
-- RLS produzca un resultado vacío.

alter table rrhh.plazas enable row level security;

grant usage on schema rrhh to authenticated;
grant select on table rrhh.plazas to authenticated;
grant update (es_activo) on table rrhh.plazas to authenticated;

drop policy if exists "read_job_positions_by_page_permission"
on rrhh.plazas;

create policy "read_job_positions_by_page_permission"
on rrhh.plazas
for select
to authenticated
using (
    exists (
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
                    and acceso.pagina in ('plazas', 'reportes de personal')
                    and acceso.permiso_ver = true
              )
          )
    )
);

drop policy if exists "deactivate_job_positions_by_delete_permission"
on rrhh.plazas;

create policy "deactivate_job_positions_by_delete_permission"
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
                    and acceso.pagina in ('plazas', 'reportes de personal')
                    and acceso.permiso_eliminar = true
              )
          )
    )
)
with check (
    es_activo = false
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
                    and acceso.pagina in ('plazas', 'reportes de personal')
                    and acceso.permiso_eliminar = true
              )
          )
    )
);

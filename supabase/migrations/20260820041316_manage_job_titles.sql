-- Registra la gestión de puestos como una página autorizable y protege las
-- operaciones de rrhh.puestos con los permisos configurados en la aplicación.

insert into public.paginas (id, nombre)
select
  '3b91e8ca-4aa3-4bfd-a112-258870bd1c02',
  'puestos'
where not exists (
  select 1
  from public.paginas
  where nombre = 'puestos'
);

insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina_puestos.id,
  acceso_plazas.rol_id,
  acceso_plazas.area_id,
  acceso_plazas.permiso_ver,
  acceso_plazas.permiso_editar,
  acceso_plazas.permiso_eliminar
from autorizacion.acceso_paginas as acceso_plazas
join public.paginas as pagina_plazas
  on pagina_plazas.id = acceso_plazas.pagina_id
join public.paginas as pagina_puestos
  on pagina_puestos.nombre = 'puestos'
where pagina_plazas.nombre = 'plazas'
on conflict (pagina_id, rol_id, area_id) do nothing;

create unique index if not exists puestos_active_name_unique
on rrhh.puestos (lower(trim(nombre)))
where es_activo = true;

alter table rrhh.puestos enable row level security;

grant usage on schema rrhh to authenticated;
grant select, insert on table rrhh.puestos to authenticated;
revoke update on table rrhh.puestos from authenticated;
grant update (es_activo) on table rrhh.puestos to authenticated;

drop policy if exists "authenticated_can_select_puestos" on rrhh.puestos;
drop policy if exists "authenticated_can_insert_puestos" on rrhh.puestos;
drop policy if exists "read_job_titles_by_page_permission" on rrhh.puestos;
drop policy if exists "create_job_titles_by_edit_permission" on rrhh.puestos;
drop policy if exists "deactivate_job_titles_by_delete_permission" on rrhh.puestos;

create policy "read_job_titles_by_page_permission"
on rrhh.puestos
for select
to authenticated
using (
  exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina in ('puestos', 'plazas')
            and acceso.permiso_ver = true
        )
      )
  )
);

create policy "create_job_titles_by_edit_permission"
on rrhh.puestos
for insert
to authenticated
with check (
  es_activo = true
  and exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = 'puestos'
            and acceso.permiso_editar = true
        )
      )
  )
);

create policy "deactivate_job_titles_by_delete_permission"
on rrhh.puestos
for update
to authenticated
using (
  es_activo = true
  and exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = 'puestos'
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
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = 'puestos'
            and acceso.permiso_eliminar = true
        )
      )
  )
);

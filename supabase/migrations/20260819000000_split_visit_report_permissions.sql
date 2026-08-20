-- Separa el acceso al cronograma del acceso a los informes de visita.
-- Los permisos existentes se copian para no cambiar el acceso de otros roles.
insert into autorizacion.paginas (id, nombre)
values (
  'e8109e52-e598-4a02-9b22-8436a28dc282',
  'cronograma de informes de visita'
)
on conflict (id) do update
set nombre = excluded.nombre;

insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  'e8109e52-e598-4a02-9b22-8436a28dc282',
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
from autorizacion.acceso_paginas
where pagina_id = '5ca72c3c-64cb-4684-ad3a-1b16b7ea4445'
on conflict (pagina_id, rol_id, area_id) do nothing;

-- La aplicación también aplica esta regla, pero persistirla evita que las
-- vistas de permisos presenten a los administradores con acceso a informes.
update autorizacion.acceso_paginas as acceso
set
  permiso_ver = false,
  permiso_editar = false,
  permiso_eliminar = false
where acceso.pagina_id = '5ca72c3c-64cb-4684-ad3a-1b16b7ea4445'
  and exists (
    select 1
    from public.vw_roles_areas as rol
    where rol.id = acceso.rol_id
      and lower(rol.rol) = 'admin'
  );

update autorizacion.acceso_paginas as acceso
set
  permiso_ver = true,
  permiso_editar = true,
  permiso_eliminar = true
where acceso.pagina_id = 'e8109e52-e598-4a02-9b22-8436a28dc282'
  and exists (
    select 1
    from public.vw_roles_areas as rol
    where rol.id = acceso.rol_id
      and lower(rol.rol) = 'admin'
  );

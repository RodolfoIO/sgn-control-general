-- Registra el reporte de personal en el mismo sistema de autorización que
-- utilizan las páginas de colaboradores y plazas. Los permisos de plazas se
-- copian como configuración inicial y luego pueden administrarse por separado.

insert into public.paginas (id, nombre)
select
  'f8bb9580-4c83-46ed-8e2c-a4c62cf9e3a1',
  'reportes de personal'
where not exists (
  select 1
  from public.paginas
  where nombre = 'reportes de personal'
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
  pagina_reporte.id,
  acceso_plazas.rol_id,
  acceso_plazas.area_id,
  acceso_plazas.permiso_ver,
  acceso_plazas.permiso_editar,
  acceso_plazas.permiso_eliminar
from autorizacion.acceso_paginas as acceso_plazas
join public.paginas as pagina_plazas
  on pagina_plazas.id = acceso_plazas.pagina_id
join public.paginas as pagina_reporte
  on pagina_reporte.nombre = 'reportes de personal'
where pagina_plazas.nombre = 'plazas'
on conflict (pagina_id, rol_id, area_id) do nothing;

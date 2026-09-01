-- Registra el cronograma de mantenimiento como una página autorizable e
-- inicializa su acceso con la misma configuración de los reportes del manual.
insert into public.paginas (id, nombre)
select
  'cf5dcbed-56c9-4da3-ac77-b57659305a7f',
  'cronograma manuales mantenimiento funcional'
where not exists (
  select 1
  from public.paginas
  where nombre = 'cronograma manuales mantenimiento funcional'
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
  pagina_cronograma.id,
  acceso_reportes.rol_id,
  acceso_reportes.area_id,
  acceso_reportes.permiso_ver,
  acceso_reportes.permiso_editar,
  acceso_reportes.permiso_eliminar
from autorizacion.acceso_paginas as acceso_reportes
join public.paginas as pagina_reportes
  on pagina_reportes.id = acceso_reportes.pagina_id
join public.paginas as pagina_cronograma
  on pagina_cronograma.nombre = 'cronograma manuales mantenimiento funcional'
where pagina_reportes.nombre = 'reportes manuales mantenimiento funcional'
on conflict (pagina_id, rol_id, area_id) do nothing;

-- Los bienes importados sin responsable ni instalación deben permanecer
-- visibles para quien puede corregirlos. Una vez editados, la instalación
-- elegida sí debe pertenecer al alcance permitido.
drop policy if exists bienes_select on inventario.bienes;
create policy bienes_select on inventario.bienes
for select
to authenticated
using (
  (
    inventario.tiene_permiso('bienes inventariables', 'ver')
    or inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'ver')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('mantenimientos de bienes', 'ver')
    or inventario.tiene_permiso('mantenimientos de bienes', 'editar')
  )
  and (
    inventario.instalacion_en_alcance(instalacion_id)
    or (
      instalacion_id is null
      and inventario.tiene_permiso('bienes inventariables', 'editar')
    )
  )
);

drop policy if exists bienes_update_autorizado on inventario.bienes;
create policy bienes_update_autorizado on inventario.bienes
for update
to authenticated
using (
  (
    inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar')
  )
  and (
    inventario.instalacion_en_alcance(instalacion_id)
    or (
      instalacion_id is null
      and inventario.tiene_permiso('bienes inventariables', 'editar')
    )
  )
)
with check (
  (
    inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar')
  )
  and inventario.instalacion_en_alcance(instalacion_id)
);

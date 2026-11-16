-- Permite corregir bienes heredados sin instalación. La instalación nueva
-- sigue validándose dentro del alcance autorizado en WITH CHECK y en la RPC.
drop policy if exists bienes_update_autorizado on inventario.bienes;
create policy bienes_update_autorizado on inventario.bienes
for update
to authenticated
using (
  (
    inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar')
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
    or inventario.tiene_permiso('vales de inventario', 'eliminar')
  )
  and inventario.instalacion_en_alcance(instalacion_id)
);

notify pgrst, 'reload schema';

## Why

Cada vale representa una sola entrega entre un emisor y un receptor, pero el modelo actual repite el responsable y la instalación de origen en cada fila de `inventario.vales_bienes`. Esa duplicación permite inconsistencias entre la cabecera y sus bienes y complica las consultas, validaciones y operaciones de escritura.

## What Changes

- Convertir `inventario.vales_traslado` en la fuente autoritativa del emisor y receptor del vale, conservando en la cabecera sus referencias de responsable e instalación de origen y destino.
- Renombrar en `inventario.vales_traslado` el hito `fecha_entrega_compras` a `fecha_entrega_inventario`, preservando los valores existentes, y exponerlo en el frontend como la fecha de entrega a Inventario.
- Reducir `inventario.vales_bienes` a una relación pura compuesta exclusivamente por `vale_id` y `bien_id`, con clave primaria compuesta y sus claves foráneas.
- Migrar los vales existentes solo cuando su origen sea coherente y actualizar las validaciones para comparar los bienes directamente contra el emisor y la instalación almacenados en la cabecera.
- Mantener sin cambios el ciclo de vida del vale, su correlativo, sus hitos documentales, sus permisos y la actualización atómica de los bienes al confirmar un traslado.
- **BREAKING** Eliminar de `inventario.vales_bienes` las columnas `origen_responsable_id`, `origen_instalacion_id` y `created_at`, y ajustar cualquier función, vista, política, trigger o contrato cliente que dependa de ellas.
- **BREAKING** Sustituir `fecha_entrega_compras`, `p_fecha_entrega_compras` y `purchasesDeliveryDate` por `fecha_entrega_inventario`, `p_fecha_entrega_inventario` e `inventoryDeliveryDate` en base de datos, RPC y frontend.
- Reconciliar la decisión previa de conservar un snapshot por bien en el cambio activo `add-inventory-asset-management`; el origen histórico pasará a conservarse una sola vez en la cabecera del vale.

## Capabilities

### New Capabilities

- `inventory-voucher-data-model`: Define la cabecera emisor–receptor como fuente autoritativa, el hito de entrega a Inventario y la composición normalizada vale–bien, incluidas sus reglas de integridad y migración.

### Modified Capabilities

Ninguna. `inventory-transfers` aún pertenece a un cambio activo y no existe como especificación principal archivada; esta propuesta documenta la normalización en una capacidad separada y deberá reconciliar ambas antes de archivar.

## Impact

- **Base de datos:** tablas `inventario.vales_traslado` e `inventario.vales_bienes`; migración y restricciones; funciones de crear, editar, confirmar, consultar y reportar vales; vistas, triggers, índices, grants y políticas RLS relacionadas.
- **Aplicación:** tipos de respuesta, mappers, acceso API, validación, consultas y pantallas de vales que consumen el snapshot eliminado o el hito renombrado a `inventoryDeliveryDate`.
- **Datos:** la migración deberá abortar ante vales sin un único emisor/origen comprobable, sin perder ni reinterpretar relaciones vale–bien.
- **Compatibilidad:** las firmas públicas deben conservar el comportamiento funcional cuando sea posible; cualquier cambio inevitable de contrato se tratará como ruptura coordinada entre la migración y el cliente.

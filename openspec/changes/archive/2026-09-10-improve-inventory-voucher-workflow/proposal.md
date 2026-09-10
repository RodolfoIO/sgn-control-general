## Why

El flujo actual de vales duplica la fecha de traslado como un envío digital separado, obliga a manipular varios campos de seguimiento a la vez y todavía no produce el formulario oficial SGN-FOR-13. Además, la jerarquía y el ancho de algunas vistas dificultan identificar al colaborador y seleccionar bienes con descripciones extensas.

## What Changes

- Tratar la confirmación del traslado como el envío digital del vale, usando `fecha_traslado` como única fecha y eliminando el hito, campo y captura separados de `fecha_envio_digital`.
- Permitir que el seguimiento documental guarde un solo hito pendiente por operación, preserve los hitos ya registrados y habilite progresivamente la recepción física, la entrega a Inventario y el enlace de OneDrive o SharePoint.
- Incorporar una vista HTML imprimible del formulario oficial SGN-FOR-13, poblada con el correlativo, fecha, instalaciones, colaboradores, bienes, valores, cantidades y observaciones del vale.
- Permitir capturar y editar observaciones opcionales en el borrador para trasladarlas al espacio correspondiente del formulario impreso.
- Cambiar la tabla de vales para mostrar el nombre del colaborador como dato principal y la instalación como información secundaria, sin alterar los datos ni los filtros.
- Mantener el diálogo de creación/edición de vales dentro de un ancho máximo estable, envolver las descripciones largas y evitar que la lista de bienes ensanche horizontalmente el formulario.
- Agregar una acción contextual para seleccionar todos los bienes visibles/disponibles o deseleccionarlos todos, respetando filtros, bienes obsoletos y la exigencia de al menos un bien al guardar.
- **BREAKING** Retirar `fecha_envio_digital` de la persistencia y de los contratos internos de vistas, RPC, respuestas y tipos del cliente; el progreso documental se calculará desde `fecha_traslado` y los hitos restantes.

## Capabilities

### New Capabilities

- `inventory-voucher-experience`: Experiencia de creación, listado e impresión de vales, incluida la vista HTML SGN-FOR-13, jerarquía colaborador–instalación, contención de descripciones y selección masiva de bienes.

### Modified Capabilities

- `inventory-voucher-data-model`: Sustituye el envío digital independiente por la fecha única de traslado y define actualizaciones incrementales que preservan los hitos documentales ya guardados.

## Impact

- Requiere una migración de Supabase para retirar `fecha_envio_digital`, agregar observaciones opcionales y ajustar restricciones, vistas, resumen y RPC de creación, edición, confirmación, seguimiento y cierre sin perder los demás datos existentes.
- Cambia interfaces, tipos de respuesta, mappers, esquemas Zod, clientes API y hooks relacionados con vales y documentación.
- Afecta `InventoryVouchersPage`, `InventoryVoucherDialog` y `VoucherDocumentationDialog`, y agrega una vista/componente de impresión que reutiliza el detalle autorizado del vale y los logotipos locales.
- La impresión será HTML/CSS tamaño carta mediante las capacidades del navegador; no se generará ni almacenará un PDF y no se agregará un servicio externo.
- Se conservan el modelo de permisos de “vales de inventario”, los estados actuales y la validación HTTPS de enlaces OneDrive/SharePoint.

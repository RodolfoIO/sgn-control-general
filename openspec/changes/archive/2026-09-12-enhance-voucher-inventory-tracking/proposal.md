## Why

El seguimiento documental de los vales ya conserva las fechas de traslado, recepción física y entrega a Inventario, además del enlace de evidencia; sin embargo, esas referencias no están disponibles de forma directa al consultar el listado ni al revisar un vale cerrado. Esto dificulta confirmar el cierre y acceder al respaldo sin entrar a procesos de edición.

## What Changes

- Mostrar la fecha de entrega a Inventario en el listado cuando el vale se encuentre cerrado.
- Incorporar una acción para abrir la evidencia documental en OneDrive o SharePoint, visible únicamente cuando el vale tenga un enlace registrado.
- Ofrecer una vista de consulta del vale que muestre sus tres hitos documentales —traslado, recepción física y entrega a Inventario— y permita abrir la evidencia disponible.
- Mantener las reglas existentes de permisos y no modificar los valores ni el estado del vale desde la vista de consulta.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `inventory-voucher-experience`: Extender la consulta del listado y del detalle de vales con los hitos documentales y el acceso condicional a la evidencia externa.

## Impact

- Afecta la interfaz de vales de inventario, el detalle consultable del vale y los tipos/consultas cliente que ya devuelven las fechas y el enlace documental.
- No requiere cambiar el flujo de captura, cierre ni el modelo de persistencia existente; el enlace se abrirá como recurso externo de OneDrive o SharePoint.

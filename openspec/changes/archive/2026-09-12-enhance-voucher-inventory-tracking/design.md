## Context

El cliente ya recibe en `InventoryVoucher` las fechas de traslado, recepción física y entrega a Inventario, así como el enlace documental. El listado actual muestra la fecha de traslado, acciones operativas y una acción de impresión; el diálogo documental se usa para actualizar hitos mientras el vale está trasladado. Ver `proposal.md` para la motivación y la especificación delta para el contrato observable.

## Goals / Non-Goals

**Goals:**

- Hacer consultable el avance documental sin reutilizar una interfaz de edición.
- Exponer la evidencia externa de forma coherente desde los puntos de consulta del vale.
- Conservar los permisos y datos ya entregados por las consultas actuales.

**Non-Goals:**

- Cambiar las reglas de validación, persistencia, cierre o captura de documentación.
- Descargar, alojar o previsualizar archivos de OneDrive o SharePoint dentro de la aplicación.
- Cambiar el diseño imprimible SGN-FOR-13.

## Decisions

### Usar una vista de consulta independiente del diálogo de actualización

Se añadirá una vista modal de solo lectura para el vale, desde la que se presentarán los tres hitos y la evidencia. Esto evita habilitar por accidente campos de actualización al revisar un vale cerrado y permite que la consulta sirva para cualquier estado visible. Se descarta reutilizar `VoucherDocumentationDialog` porque está orientado a guardar hitos y cerrar vales.

### Reutilizar los datos ya cargados por el listado

La acción de consulta del listado recibirá el `InventoryVoucher` de la fila; no se agregará una llamada remota solo para las fechas y el enlace, que ya están disponibles. Se descarta crear un endpoint adicional porque no aporta información nueva para este alcance.

### Tratar la evidencia como enlace externo condicional

El botón de evidencia se construirá solamente si `documentUrl` contiene un valor y abrirá el enlace en un contexto externo seguro. Esta decisión preserva la responsabilidad del almacenamiento en OneDrive/SharePoint y evita incorporar un visor o almacenamiento de archivos a la aplicación.

### Mantener la fecha de entrega contextual al cierre en la tabla

La tabla mostrará la fecha de entrega a Inventario como dato de cierre exclusivamente para filas `cerrado`; los demás estados seguirán mostrando su avance mediante el contador/documentación existente. Así se distingue la confirmación final de hitos parciales.

## Risks / Trade-offs

- [Un enlace externo puede dejar de ser accesible o exigir autenticación de Microsoft] → La aplicación abrirá la URL provista sin prometer disponibilidad ni contenido; el propietario del enlace conserva su control de acceso.
- [La tabla puede ganar densidad visual] → La fecha se limita a vales cerrados y la información completa vive en la vista de consulta.
- [Datos de fila potencialmente desactualizados después de editar] → Las mutaciones existentes invalidarán la consulta/listado como hoy; la vista se abrirá con el resultado actualizado disponible.

## Migration Plan

1. Incorporar los elementos de consulta y de evidencia condicional en el cliente.
2. Verificar los estados borrador, trasladado, cerrado y anulado, con y sin enlace documental.
3. Publicar junto con la versión regular del frontend; no hay migración de datos ni rollback de base de datos requerido. Si es necesario revertir, retirar las acciones y la columna/valor de consulta no afecta los registros existentes.

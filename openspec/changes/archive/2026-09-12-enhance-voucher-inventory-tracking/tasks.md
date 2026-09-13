## 1. Consulta documental del vale

- [x] 1.1 Crear una vista modal de solo lectura para un vale de inventario que muestre traslado, recepción física y entrega a Inventario, usando los datos ya cargados; verificar manualmente que los hitos ausentes se indiquen como pendientes y que no existan controles de edición.
- [x] 1.2 Incorporar en el listado una acción de consulta para usuarios con permiso de visualización y conectarla con la vista modal; verificar manualmente la apertura para vales borrador, trasladado, cerrado y anulado.

## 2. Entrega y evidencia en los puntos de consulta

- [x] 2.1 Mostrar la fecha de entrega a Inventario para cada vale cerrado en el listado, sin presentarla como dato de cierre en otros estados; verificar manualmente ambos casos y el formato de fecha.
- [x] 2.2 Añadir el botón de evidencia externa en el listado y en la vista de consulta sólo cuando exista `documentUrl`, abriendo el enlace en un contexto externo seguro; verificar manualmente un vale con enlace de OneDrive o SharePoint y otro sin enlace.

## 3. Verificación de integración

- [x] 3.1 Ejecutar `npm run lint` y corregir los problemas atribuibles al cambio.
- [x] 3.2 Ejecutar `npm run build` y verificar que la compilación de producción finaliza correctamente.

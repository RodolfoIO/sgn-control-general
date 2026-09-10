## 1. Preparar la migración

- [x] 1.1 Inventariar todas las vistas, RPC, triggers, políticas, índices, tipos y mappers que referencian columnas de `inventario.vales_bienes` o el nombre `fecha_entrega_compras`, y verificar que la lista cubra cada coincidencia encontrada en SQL y TypeScript.
- [x] 1.2 Capturar en una base local previa al cambio los conteos de vales, asociaciones vale–bien y estados, y verificar que las consultas de referencia puedan repetirse después de migrar.
- [x] 1.3 Generar con la CLI de Supabase una migración posterior a las existentes y verificar que aparezca en la lista local de migraciones sin modificar archivos de migración anteriores.

## 2. Normalizar el modelo y las escrituras

- [x] 2.1 Agregar a la migración el bloqueo y las prevalidaciones de cabecera/origen, y verificar con datos inconsistentes que la migración falle con un error accionable y revierta todos sus cambios.
- [x] 2.2 Ajustar las RPC de creación y edición para insertar solo `vale_id` y `bien_id`, y verificar por consulta que acepten bienes únicos del emisor y rechacen bienes ajenos, inexistentes o repetidos.
- [x] 2.3 Ajustar la confirmación para bloquear los bienes y comparar su responsable e instalación vigentes directamente contra la cabecera, y verificar que un origen obsoleto conserve el vale en borrador y no actualice parcialmente ningún bien.
- [x] 2.4 Conservar la protección de los detalles de vales confirmados y verificar que solo un borrador permita insertar o eliminar pares vale–bien.

## 3. Adaptar lecturas y eliminar la duplicación

- [x] 3.1 Reemplazar las vistas de vales e historial para obtener emisor, receptor e instalaciones desde `vales_traslado`, y verificar que mantengan nombres, tipos, permisos y resultados funcionales para los mismos vales.
- [x] 3.2 Ajustar la RPC de detalle y cualquier JSON agregado para derivar los campos de origen desde la cabecera, y verificar que un vale con varios bienes devuelva en todos ellos el emisor y la instalación correctos.
- [x] 3.3 Renombrar `vales_traslado.fecha_entrega_compras` a `fecha_entrega_inventario` y actualizar restricciones, RPC, vistas y respuestas, verificando que todos los valores previos se conserven y que el nombre anterior desaparezca del esquema SQL activo.
- [x] 3.4 Eliminar de `inventario.vales_bienes` `origen_responsable_id`, `origen_instalacion_id` y `created_at` sin usar `CASCADE`, y verificar en el catálogo que solo existan `vale_id` y `bien_id`.
- [x] 3.5 Verificar y, si hace falta, restablecer la clave primaria compuesta, las dos claves foráneas restrictivas, RLS, grants, políticas e índices del detalle; confirmar mediante consultas de catálogo y pruebas autorizadas/no autorizadas que no se amplió el acceso.

## 4. Mantener contratos y artefactos coherentes

- [x] 4.1 Revisar API, respuestas, interfaces y mappers del cliente para eliminar cualquier dependencia directa del snapshot del detalle, conservando los campos derivados que usa la UI, y verificar que la búsqueda del repositorio no encuentre accesos a columnas eliminadas.
- [x] 4.2 Sustituir `purchasesDeliveryDate` por `inventoryDeliveryDate` en schemas, tipos, mappers, API, consultas y componentes, mostrar la etiqueta “Entrega a Inventario” y verificar que el frontend permita guardar, recargar y validar cronológicamente el valor sin referencias al nombre anterior.
- [x] 4.3 Actualizar los artefactos activos de `add-inventory-asset-management` que exigen un snapshot por bien o llaman al hito “entrega a Compras”, y verificar que propuesta, diseño, especificación y tareas ya no contradigan `inventory-voucher-data-model`.

## 5. Verificar migración y comportamiento integral

- [x] 5.1 Aplicar todas las migraciones en una base local limpia, verificar que no haya errores ni alertas relevantes de los asesores y confirmar que los conteos de vales, asociaciones y estados coincidan con la línea base.
- [x] 5.2 Probar por SQL/RPC la creación, edición, confirmación, seguimiento documental, cierre, detalle e historial de un vale con varios bienes, y verificar cada escenario de `specs/inventory-voucher-data-model/spec.md`, incluidos el rechazo de emisor y receptor iguales y las reglas de `fecha_entrega_inventario`.
- [x] 5.3 Ejecutar una prueba concurrente donde cambie el origen de un bien antes de confirmar, y verificar que el vale permanezca en borrador sin movimientos parciales ni actualizaciones perdidas.
- [x] 5.4 Ejecutar `npm run lint` y `npm run build`, y verificar manualmente en escritorio y móvil que crear, editar, consultar, confirmar y documentar vales muestra y conserva `inventoryDeliveryDate` correctamente. Los errores restantes de lint son preexistentes y ajenos a este refactor.
- [x] 5.5 Ejecutar la validación estricta de OpenSpec para ambos cambios de inventario y verificar que no existan requisitos incompatibles antes de sincronizar o archivar.

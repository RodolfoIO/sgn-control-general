## Context

Véase `proposal.md` para la motivación y `specs/inventory-voucher-data-model/spec.md` para el contrato verificable. El esquema privado `inventario` expone la operación mediante vistas `security_invoker` y RPC públicas; RLS, grants y funciones de dominio protegen las tablas subyacentes.

La migración base creó `vales_traslado` con el receptor y `fecha_entrega_compras` en la cabecera, y `vales_bienes` con un snapshot del origen por bien. La migración de refinamiento todavía no versionada añade `origen_responsable_id` y `origen_instalacion_id` a la cabecera y rellena esos valores desde el detalle, pero continúa escribiendo y consultando las copias por bien. El cliente ya interpreta los pares origen/destino como emisor/receptor y el hito anterior como `purchasesDeliveryDate`.

El cambio cruza migraciones, vistas, RPC, triggers, políticas y tipos del cliente. El repositorio no tiene una suite automatizada, por lo que la verificación requiere consultas de integridad, ejecución de RPC y recorrido manual del flujo de vales.

## Goals / Non-Goals

**Goals:**

- Dejar `inventario.vales_bienes` con exactamente dos columnas y conservar sus claves foráneas y clave primaria compuesta.
- Mantener una sola fuente para el emisor, receptor y las instalaciones del traslado.
- Preservar las relaciones existentes y abortar atómicamente si los datos anteriores no se pueden normalizar sin ambigüedad.
- Mantener compatibles las respuestas de vistas y RPC que consume la aplicación, derivando sus campos de origen desde la cabecera.
- Conservar la detección de borradores obsoletos y la confirmación atómica bajo concurrencia.
- Renombrar el hito de entrega a Inventario de extremo a extremo, preservando las fechas existentes y evitando dos nombres simultáneos para el mismo dato.

**Non-Goals:**

- Renombrar el esquema `inventario`, las RPC públicas o los campos de respuesta usados por el cliente.
- Cambiar estados, correlativos, hitos documentales, reglas de cierre o permisos de vales.
- Permitir que un vale contenga bienes de varios emisores o instalaciones de origen.
- Rediseñar la interfaz de captura de vales.
- Cambiar el significado o el orden de los demás hitos documentales.

## Decisions

### 1. Usar la cabecera existente como agregado emisor–receptor

Se conservarán los nombres físicos actuales `origen_responsable_id`, `origen_instalacion_id`, `destino_responsable_id` y `destino_instalacion_id` en `inventario.vales_traslado`. En el dominio y la interfaz, origen y destino continuarán presentándose como emisor y receptor. La restricción que exige responsables distintos y las claves foráneas permanecerán en la cabecera.

Esto evita una ruptura de firmas y tipos que no aporta valor a la normalización. Se descartó renombrar las columnas a `emisor_id` y `receptor_id` porque obligaría a cambiar contratos públicos sin modificar el significado ni la integridad del modelo.

### 2. Convertir `vales_bienes` en una tabla puente estricta

La tabla conservará solamente `vale_id` y `bien_id`, ambos `NOT NULL`, con clave primaria `(vale_id, bien_id)` y claves foráneas restrictivas a la cabecera y al bien. Se eliminarán `origen_responsable_id`, `origen_instalacion_id` y `created_at`.

Se descartó conservar `created_at` como metadato técnico porque el requisito es una relación de dos columnas y la fecha relevante del movimiento ya vive en la cabecera. También se descartó mantener los snapshots como columnas generadas o redundantes: seguirían creando dos fuentes susceptibles de divergir.

### 3. Aplicar una migración progresiva y transaccional

La implementación creará una migración nueva posterior a las migraciones actuales, sin reescribir su historial. Dentro de la misma transacción se realizará este orden:

1. Bloquear las tablas de vales durante la validación estructural para impedir escrituras concurrentes.
2. Verificar que cada cabecera tiene origen completo, que emisor y receptor son distintos y que cada detalle coincide con el origen de su cabecera.
3. Reemplazar vistas y funciones dependientes para obtener el origen desde `vales_traslado` y para insertar en `vales_bienes` solo las dos claves.
4. Actualizar la confirmación para comparar cada `bien` bloqueado directamente contra el origen de la cabecera.
5. Eliminar las tres columnas adicionales del detalle sin `CASCADE`, de modo que una dependencia olvidada haga fallar la migración en vez de borrarse silenciosamente.
6. Reafirmar grants, RLS, políticas e índices necesarios y comprobar la estructura final en el catálogo.

Una migración posterior reduce el riesgo de alterar archivos de trabajo existentes y ofrece una ruta única tanto para bases nuevas como actualizadas. Se descartó recrear toda la tabla porque implicaría más bloqueo, reconstrucción de políticas y riesgo sobre las relaciones existentes.

### 4. Mantener los contratos de lectura derivados desde la cabecera

`vw_inventario_historial_traslados`, `vw_inventario_vales`, la consulta de detalle y cualquier JSON de bienes continuarán exponiendo los campos de origen que hoy consume la aplicación, pero los resolverán al unir cada detalle con su cabecera. Si una salida histórica conserva `created_at`, utilizará `vales_traslado.created_at`, que representa la creación del documento.

Esto permite que el cambio físico sea transparente para el cliente. Se descartó eliminar inmediatamente los campos de origen de las respuestas porque obligaría a rediseñar mappers y pantallas sin ser necesario para cumplir el modelo solicitado.

### 5. Validar el origen vigente sin snapshot por bien

Las RPC de crear y editar validarán que todos los UUID recibidos existan una sola vez y que cada bien pertenezca al emisor y a la instalación de la cabecera antes de guardar los pares. La confirmación bloqueará los bienes en orden estable y volverá a comparar `bienes.responsable_id` e `instalacion_id` con la cabecera. Ante una diferencia, abortará antes de actualizar cualquier bien o estado.

La inmutabilidad de la cabecera después de confirmar preserva el origen histórico común. Se descartó depender solamente de la validación al crear el borrador porque un bien puede cambiar mientras el vale permanece abierto.

### 6. Conservar el límite de seguridad actual

El esquema `inventario` seguirá fuera de la exposición directa prevista y las tablas mantendrán RLS. Las vistas continuarán como `security_invoker`, y las RPC conservarán `security invoker`, comprobaciones explícitas de permiso y `search_path` vacío. Las políticas del detalle se simplificarán solo si referencian columnas eliminadas; no se ampliará acceso.

### 7. Renombrar el hito como entrega a Inventario en todas las capas

La migración renombrará `inventario.vales_traslado.fecha_entrega_compras` a `fecha_entrega_inventario`, lo que conserva los valores sin duplicar columnas ni ejecutar una copia fila por fila. Las restricciones de orden documental y cierre se recrearán o actualizarán para referenciar el nombre nuevo. La RPC documental aceptará `p_fecha_entrega_inventario`, y sus respuestas y vistas expondrán `fecha_entrega_inventario` exclusivamente.

El cliente sustituirá `purchasesDeliveryDate` por `inventoryDeliveryDate` en tipos, schemas, mappers, llamadas RPC, formularios, indicadores de avance y vistas. La etiqueta visible será “Entrega a Inventario”. Se descarta mantener alias temporales porque el frontend y la migración se despliegan como una unidad y dos nombres prolongarían la ambigüedad que este cambio corrige.

## Risks / Trade-offs

- [Existen vales heredados con orígenes mixtos o sin origen] → Ejecutar las comprobaciones antes de eliminar columnas y abortar toda la migración con un mensaje que identifique los vales conflictivos.
- [Una vista o función aún depende de columnas del detalle] → Eliminar columnas sin `CASCADE`, inventariar dependencias por búsqueda y catálogo, y exigir que la migración falle si queda alguna.
- [Un bien cambia mientras se confirma el vale] → Bloquear los bienes en orden estable y validar su estado vigente contra la cabecera dentro de la misma transacción.
- [Sustituir `detalle.created_at` por `vale.created_at` cambia el significado fino de esa marca] → Documentar que representa la creación del documento; el cliente actual no utiliza ese campo para decisiones de negocio.
- [Dos cambios OpenSpec activos describen decisiones incompatibles] → Actualizar o sincronizar `add-inventory-asset-management` antes del archivo para retirar toda exigencia de snapshot por bien y evitar contratos contradictorios.
- [El DDL bloquea brevemente escrituras de vales] → Ejecutar la migración en una ventana controlada y mantener la transacción corta, sin transformaciones fila por fila.
- [El renombrado rompe clientes que todavía envían `p_fecha_entrega_compras`] → Desplegar la migración y el frontend coordinadamente, actualizar todos los consumidores encontrados y verificar que el nombre anterior no permanezca en SQL ni TypeScript.

## Migration Plan

1. Levantar una base local limpia con las migraciones actuales y capturar conteos de vales, pares vale–bien y vales por estado.
2. Generar una migración nueva con la CLI de Supabase y agregar la prevalidación atómica de cabeceras y detalles.
3. Renombrar `fecha_entrega_compras` a `fecha_entrega_inventario`, actualizar restricciones, RPC y vistas, y preservar cada valor existente.
4. Reemplazar las demás RPC y vistas dependientes manteniendo sus nombres, permisos y formas de respuesta salvo el hito renombrado.
5. Eliminar las columnas redundantes, verificar la lista exacta de columnas, las claves, RLS, grants, políticas e índices, y ejecutar los asesores disponibles.
6. Actualizar el frontend para consumir y mostrar `inventoryDeliveryDate` con la etiqueta “Entrega a Inventario”.
7. Probar creación, edición, confirmación válida, seguimiento documental, rechazo por origen obsoleto, detalle, historial y permisos; comprobar que los conteos, asociaciones y fechas iniciales no cambiaron.
8. Ejecutar lint y build, y recorrer manualmente el flujo de vales en escritorio y móvil.
9. Reconciliar los artefactos del cambio activo de inventario antes de sincronizar o archivar esta capacidad.

Si la migración falla antes del commit, PostgreSQL revertirá toda la operación. Después de desplegar, el rollback requerirá una migración inversa que recree las columnas de origen y las rellene desde la cabecera; `created_at` solo podrá reconstruirse con la fecha de la cabecera, por lo que se deberá conservar un respaldo previo si ese detalle técnico necesita recuperación exacta.

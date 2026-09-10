## Context

El módulo de Inventario ya confirma borradores mediante `inventario_confirmar_vale`, guarda cuatro campos documentales mediante una RPC de reemplazo completo y obtiene la lista/detalle desde `vw_inventario_vales` e `inventario_obtener_vale`. En el cliente, `InventoryVouchersPage` solicita la fecha con un diálogo nativo, `VoucherDocumentationDialog` envía los cuatro campos juntos y `InventoryVoucherDialog` carga hasta cien bienes en una lista cuyo texto está truncado.

La cabecera actual contiene `fecha_traslado`, `fecha_envio_digital`, recepción física, entrega a Inventario y enlace; el progreso cuenta los últimos cuatro. El detalle disponible para imprimir no contiene todavía puesto de los colaboradores, serie ni valor de los bienes, y la cabecera no tiene observaciones. Los logotipos de CDAG ya existen bajo `public/`, por lo que no es necesario depender de la URL externa presente en el HTML de referencia. Véanse `proposal.md` y los deltas en `specs/` para el comportamiento requerido.

## Goals / Non-Goals

**Goals:**

- Mantener una sola fecha autoritativa para el movimiento y el envío digital en base de datos, API y UI.
- Convertir el seguimiento en operaciones de parche de un solo hito que no puedan borrar otros valores por omisión.
- Producir el SGN-FOR-13 con componentes React y CSS de impresión, usando datos autorizados y escapados normalmente.
- Conservar la corrección cronológica, el cierre explícito y el modelo de permisos ya implementado.
- Ampliar el detalle del vale solo con los datos necesarios para editar observaciones e imprimir.

**Non-Goals:**

- Generar, subir, firmar digitalmente o almacenar archivos PDF.
- Integrar Microsoft Graph, OneDrive o SharePoint más allá de validar y guardar el enlace.
- Crear un diseñador configurable de formularios o cambiar el contenido normativo del SGN-FOR-13.
- Agrupar bienes iguales como cantidades mayores a uno; cada registro de bien seguirá ocupando una fila con cantidad uno.
- Introducir snapshots históricos nuevos de nombres, puestos o instalaciones; la impresión seguirá el contrato actual que resuelve esos datos desde sus identificadores.

## Decisions

### 1. Eliminar `fecha_envio_digital` y calcular el progreso desde `fecha_traslado`

Una migración retirará `fecha_envio_digital` de `inventario.vales_traslado` después de reemplazar los objetos que dependen de ella. `inventario_confirmar_vale` conservará su entrada `p_fecha_traslado`, pero esa operación representará también el envío digital. La vista de vales, el resumen, el detalle, las respuestas y los modelos del cliente dejarán de exponer la columna.

El progreso continuará siendo de cuatro pasos para evitar una regresión visual: traslado/envío, recepción física, entrega a Inventario y enlace. Para registros existentes, `fecha_traslado` será autoritativa aunque el antiguo envío digital sea nulo o diferente; las otras fechas y el enlace se conservarán.

Se prefiere eliminar la columna en vez de sincronizar dos valores con una restricción o trigger porque dos campos equivalentes seguirían ampliando las firmas y permitirían que código futuro vuelva a tratarlos como eventos distintos.

### 2. Guardar exactamente un hito mediante una RPC discriminada

La RPC de reemplazo completo se sustituirá por una operación que reciba el vale, un discriminador cerrado —`recepcion_fisica`, `entrega_inventario` o `enlace_documental`— y el único valor correspondiente. Dentro de una transacción, bloqueará la cabecera, comprobará permiso y estado, modificará solo la columna elegida y validará el estado resultante completo antes de confirmar.

Las fechas deberán ser iguales o posteriores a su predecesora. El enlace solo podrá registrarse después de las dos fechas, usará el helper documental existente y no aceptará vacío como borrado. La misma operación permitirá corregir un hito ya guardado si el resultado conserva el orden. La UI enviará una mutación por guardado e invalidará listado, detalle y resumen después del éxito.

Se prefiere el discriminador sobre parámetros anulables porque Postgres/Supabase no distingue de forma segura entre “campo omitido” y “borrar con null” en la firma actual. También evita tres RPC casi idénticas y hace explícito que cada petición cambia una sola cosa.

### 3. Mantener el cierre como acción explícita y separada

Guardar el enlace final no cerrará automáticamente el vale. `inventario_cerrar_vale` seguirá comprobando `fecha_traslado`, recepción física, entrega a Inventario y enlace antes de cambiar el estado. En el diálogo, los hitos guardados se mostrarán con su valor, los pendientes se habilitarán según sus predecesores y cada edición tendrá una acción de guardado individual; el botón de cierre aparecerá solo cuando el conjunto esté completo.

Este diseño conserva la distinción actual entre documentar y cerrar, permite revisar el enlace y evita una transición irreversible como efecto secundario de capturar un campo.

### 4. Agregar observaciones opcionales a la cabecera del borrador

La migración agregará `observaciones text null`. Las RPC de creación y edición normalizarán espacios y cadenas vacías a `NULL`; la edición seguirá limitada al estado `borrador`. Vista, detalle, interfaces, mapper y formulario incorporarán el campo, mostrado como un área de texto de ancho completo. Confirmar no volverá a tocarlo.

Se almacena en la cabecera y no solo en el componente de impresión porque forma parte del documento oficial y debe reproducirse de manera estable al volver a abrirlo.

### 5. Usar una ruta protegida y un componente React para imprimir

Se agregará una ruta del estilo `/home/inventario/vales/:valeId/imprimir`, protegida por el permiso de visualización de vales. La página consultará el detalle autorizado, presentará estados de carga/error y habilitará `window.print()` desde un botón que se oculta en medios de impresión. El marcado se construirá con JSX; no se insertará el HTML adjunto mediante `dangerouslySetInnerHTML`.

El contrato de detalle se ampliará con observaciones, puestos de emisor/receptor y, por bien, serie y valor. La vista usará `/LOGO-CDAG.png`, formateo `dd/MM/yyyy`, moneda quetzal y una fila por bien. Los ausentes se convertirán a texto vacío o una etiqueta legible antes del render.

Los estilos incluirán `@page { size: Letter; }`, un lienzo máximo de 8.5 × 11 pulgadas, colores aptos para impresión, encabezado repetible para tablas y `break-inside: avoid` en filas y firmas. Si el contenido excede una hoja, el flujo continuará sin superponer bloques. Se prefiere una ruta sobre una ventana emergente porque conserva navegación, estados de consulta y permisos sin depender de bloqueadores de popups.

### 6. Resolver selección masiva sobre el resultado elegible mostrado

“Seleccionar todos” calculará la unión entre la selección actual y los identificadores del resultado filtrado cargado, usando un conjunto para evitar duplicados. No incluirá elementos obsoletos mostrados solo para permitir retirarlos de un borrador. “Deseleccionar todos” vaciará la selección completa, incluso si hay una búsqueda activa, como indica su etiqueta.

El control mostrará la acción adecuada y el conteo de seleccionados. Esta semántica permite conservar selecciones hechas antes de buscar, mientras la deselección total ofrece una salida inequívoca. Se limita al conjunto realmente mostrado para que la acción nunca seleccione en silencio bienes que el usuario no pudo revisar.

### 7. Contener el diálogo y envolver texto sin truncar información

El contenido del diálogo tendrá ancho máximo relativo al viewport, `min-width: 0` en descendientes flex/grid y contenedores con `overflow-wrap: anywhere` o utilidades equivalentes. La descripción sustituirá el truncado de una línea por texto multilínea; solo la lista mantendrá desplazamiento vertical.

En la tabla, los bloques de emisor y receptor invertirán exclusivamente el orden tipográfico actual: colaborador con peso principal e instalación en texto secundario. No se cambiará el orden de columnas ni el contrato de consulta.

## Risks / Trade-offs

- [Registros históricos tienen fechas de traslado y envío digital diferentes] → Declarar `fecha_traslado` como autoridad, inventariar las diferencias antes de aplicar la migración y conservar intactos los hitos posteriores.
- [Una corrección individual puede romper el orden con un hito posterior ya guardado] → Bloquear la fila y validar la secuencia resultante completa antes de actualizar.
- [El detalle imprimible resuelve puesto y nombres vigentes, que podrían cambiar después del traslado] → Mantener el comportamiento coherente con las vistas actuales y documentar que snapshots laborales históricos requerirían un cambio de modelo separado.
- [Muchos bienes o descripciones extensas pueden producir más de una página] → Permitir flujo multipágina, repetir encabezados de tabla y evitar cortes internos en filas y bloques de firma.
- [El navegador puede imprimir márgenes o encabezados propios] → Definir tamaño/márgenes en CSS y mantener una previsualización legible; indicar al usuario que los encabezados y pies del navegador dependen de su configuración.
- [La acción masiva puede parecer global con una búsqueda activa] → Etiquetar el control junto al resultado, mantener el conteo visible y especificar que selecciona el conjunto mostrado por el filtro actual.
- [Retirar una columna rompe clientes desplegados antes que la nueva UI] → Desplegar migración y frontend de forma coordinada en preproducción, verificando que no existan consumidores externos de las RPC/vistas internas.

## Migration Plan

1. Medir en la base objetivo cuántos vales tienen discrepancias entre `fecha_traslado` y `fecha_envio_digital`, y confirmar que los consumidores se limitan a este frontend.
2. Crear una migración correctiva transaccional que agregue `observaciones`, reemplace restricciones y RPC, reconstruya vistas/resumen/detalle con el nuevo contrato y retire finalmente `fecha_envio_digital`.
3. Verificar que vales existentes con seguimiento parcial conservan recepción física, entrega a Inventario, enlace, estado y asociaciones de bienes; confirmar que el progreso deriva del traslado.
4. Actualizar tipos, mappers, API, queries y formularios; después incorporar la ruta y vista de impresión y los ajustes de tabla/selección.
5. Validar una actualización desde el esquema actual y una base limpia, ejecutar build y lint dirigido, y recorrer creación, confirmación, tres guardados individuales, cierre e impresión en escritorio y viewport estrecho.
6. Desplegar primero en preproducción dentro de una ventana coordinada, publicar el frontend inmediatamente después y repetir los recorridos con permisos de lector y editor.

Antes de producción, el rollback puede restaurar la base de validación y el frontend anterior. Si fuera necesario corregir después de desplegar datos reales, se aplicará una migración hacia adelante que vuelva a agregar `fecha_envio_digital` poblándola desde `fecha_traslado`; no se revertirán ni borrarán observaciones o hitos capturados.

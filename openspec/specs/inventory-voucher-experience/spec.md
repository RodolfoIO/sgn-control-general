# inventory-voucher-experience Specification

## Purpose

Definir una experiencia clara y contenida para crear, revisar e imprimir vales de inventario con el formato oficial SGN-FOR-13.

## Requirements

### Requirement: Generar un PDF oficial para la entrega digital
El sistema SHALL generar un PDF descargable y adjuntable del formulario SGN-FOR-13 para un vale válido, independientemente de que el usuario lo envíe por correo. El archivo MUST contener la misma información oficial de la vista imprimible, identificarse de forma legible con el correlativo del vale y no MUST incluir controles propios de la aplicación.

#### Scenario: Consultar el PDF sin enviar correo
- **WHEN** un usuario abre la acción de PDF de un vale en borrador o trasladado
- **THEN** el sistema genera y muestra el PDF oficial sin solicitar ni registrar un envío de correo

#### Scenario: Adjuntar un vale listo para enviar
- **WHEN** el usuario confirma el envío de un vale válido desde el diálogo de correo
- **THEN** el sistema genera el PDF oficial del vale y lo incorpora como adjunto de la entrega digital

#### Scenario: Fallar al generar el documento
- **WHEN** el sistema no puede generar el PDF antes de solicitar el envío
- **THEN** no solicita el correo ni registra el traslado y comunica el error al usuario

### Requirement: Generar una vista HTML imprimible del SGN-FOR-13
El sistema SHALL ofrecer a los usuarios con permiso de visualización una vista HTML tamaño carta del vale SGN-FOR-13 cuando el vale tenga fecha de traslado. La vista MUST incluir el encabezado y metadatos fijos del formato adjunto, correlativo, lugar y fecha, partes de la entrega, bienes, firmas y observaciones, y SHALL permitir iniciar la impresión del navegador sin generar ni almacenar un PDF.

#### Scenario: Abrir un vale trasladado para impresión
- **WHEN** un usuario autorizado solicita imprimir un vale `trasladado` o `cerrado`
- **THEN** el sistema abre una vista HTML del SGN-FOR-13 poblada con los datos de ese vale y ofrece la acción de imprimir

#### Scenario: Intentar imprimir un borrador sin fecha
- **WHEN** un usuario solicita imprimir un vale que todavía no tiene `fecha_traslado`
- **THEN** el sistema impide la impresión e informa que primero debe confirmarse el traslado

#### Scenario: Imprimir sin controles de la aplicación
- **WHEN** el navegador prepara la vista del vale para impresión
- **THEN** la página usa tamaño carta, conserva bordes y jerarquía del formulario y oculta botones, navegación y controles ajenos al documento

### Requirement: Representar fielmente los datos del vale en el formulario
La vista imprimible MUST mostrar la instalación de origen y `fecha_traslado` como lugar y fecha; el correlativo completo como número de vale; y los nombres, puestos e instalaciones de emisor y receptor en sus bloques de firma. Por cada bien SHALL mostrar un ordinal, descripción, número de inventario, serie, valor monetario y cantidad uno, sin presentar valores nulos como texto literal.

#### Scenario: Vale con varios bienes
- **WHEN** se imprime un vale que contiene varios bienes
- **THEN** el formulario muestra una fila por bien en el orden recibido, seguida por la leyenda de última línea

#### Scenario: Bien con datos opcionales ausentes
- **WHEN** un bien no tiene serie, valor u otro dato opcional disponible
- **THEN** el formulario deja el dato vacío o usa una indicación legible sin imprimir `null` ni `undefined`

#### Scenario: Datos que exceden una página
- **WHEN** el contenido de bienes o texto no cabe en una sola hoja
- **THEN** el navegador puede continuar en hojas adicionales sin cortar una fila de bien ni superponer firmas o contenido

### Requirement: Priorizar al colaborador en la tabla de vales
En las columnas de emisor y receptor, el sistema MUST mostrar el nombre del colaborador como información principal y su instalación como información secundaria. Para un vale con estado `cerrado`, el listado MUST mostrar también la fecha de entrega a Inventario. El listado SHALL conservar los demás datos y criterios funcionales existentes, y SHALL ofrecer una acción de consulta para los vales que el usuario tenga permiso de ver.

#### Scenario: Consultar emisor y receptor
- **WHEN** un usuario visualiza una fila de la tabla de vales
- **THEN** identifica primero el nombre de cada colaborador y debajo su instalación con menor jerarquía visual

#### Scenario: Mostrar la entrega de un vale cerrado
- **WHEN** un usuario consulta una fila cuyo vale está en estado `cerrado`
- **THEN** el listado muestra su fecha de entrega a Inventario en un formato legible

#### Scenario: No atribuir una entrega a un vale no cerrado
- **WHEN** un usuario consulta un vale cuyo estado no es `cerrado`
- **THEN** el listado no lo presenta como entregado a Inventario mediante la fecha reservada para el cierre

### Requirement: Consultar el seguimiento documental de un vale
El sistema SHALL permitir que un usuario con permiso de visualización abra una consulta de un vale desde el módulo de inventario. La consulta MUST mostrar `fecha_traslado`, `fecha_recepcion_fisica` y `fecha_entrega_inventario`, identificando de forma legible los hitos que aún no estén registrados. Esta consulta MUST ser de solo lectura y no alterar el estado ni los datos del vale.

#### Scenario: Abrir un vale con seguimiento completo
- **WHEN** un usuario autorizado abre un vale que tiene los tres hitos documentales registrados
- **THEN** la consulta muestra las fechas de traslado, recepción física y entrega a Inventario correspondientes a ese vale

#### Scenario: Abrir un vale con hitos pendientes
- **WHEN** un usuario autorizado abre un vale trasladado que todavía no registra uno o más hitos posteriores
- **THEN** la consulta conserva visibles todos los hitos e identifica cada valor ausente como pendiente

### Requirement: Abrir evidencia documental disponible
El sistema MUST mostrar una acción para abrir el documento de evidencia únicamente cuando el vale tenga un enlace documental registrado. Al usar la acción, el sistema SHALL abrir el enlace HTTPS de OneDrive o SharePoint como recurso externo, sin modificar el vale. La acción SHALL estar disponible tanto en el listado como en la consulta del vale cuando corresponda.

#### Scenario: Abrir la evidencia desde el listado
- **WHEN** un usuario autorizado consulta un vale con un enlace documental registrado
- **THEN** el listado muestra una acción para abrir ese documento de evidencia

#### Scenario: Abrir la evidencia desde la consulta del vale
- **WHEN** un usuario autorizado abre la consulta de un vale con un enlace documental registrado
- **THEN** la consulta muestra una acción para abrir ese mismo documento de evidencia

#### Scenario: Ocultar la acción sin evidencia
- **WHEN** un vale no tiene un enlace documental registrado
- **THEN** el listado y la consulta no muestran una acción para abrir evidencia

### Requirement: Contener descripciones extensas dentro del diálogo
El diálogo de creación o edición del vale SHALL mantener un ancho máximo estable respecto del viewport y MUST envolver las descripciones de los bienes en varias líneas. Ninguna descripción SHALL ampliar horizontalmente el diálogo ni exigir desplazamiento horizontal para completar el formulario.

#### Scenario: Mostrar una descripción extensa
- **WHEN** la lista contiene un bien cuya descripción supera el ancho disponible
- **THEN** el texto se ajusta en varias líneas dentro de su fila y el ancho del diálogo no cambia

#### Scenario: Usar el diálogo en una pantalla estrecha
- **WHEN** el viewport es menor que el ancho máximo del diálogo
- **THEN** el formulario se adapta al ancho disponible y mantiene visibles sus controles sin desbordamiento horizontal

### Requirement: Seleccionar o deseleccionar bienes en conjunto
El diálogo SHALL proporcionar una acción para seleccionar todos los bienes elegibles mostrados por el filtro actual y una acción para deseleccionar todos los bienes seleccionados. La selección masiva MUST evitar duplicados, MUST NOT incorporar bienes obsoletos o incompatibles con el origen y SHALL actualizar inmediatamente el conteo y la validación del formulario.

#### Scenario: Seleccionar todos los bienes disponibles
- **WHEN** el usuario activa “Seleccionar todos” con bienes elegibles en la lista actual
- **THEN** el sistema agrega una sola vez el identificador de cada bien elegible mostrado y actualiza el resumen de selección

#### Scenario: Seleccionar todos con una búsqueda activa
- **WHEN** el usuario filtra la lista y activa “Seleccionar todos”
- **THEN** el sistema selecciona los bienes elegibles que coinciden con el filtro sin alterar selecciones válidas realizadas fuera de ese resultado

#### Scenario: Deseleccionar todos
- **WHEN** el usuario activa “Deseleccionar todos”
- **THEN** el sistema limpia la selección completa y vuelve a mostrar la validación que exige al menos un bien antes de guardar

#### Scenario: Conservar bienes incompatibles fuera de la selección masiva
- **WHEN** el detalle de un borrador contiene un bien cuyo responsable o instalación ya no coincide con el origen
- **THEN** las acciones masivas no vuelven a seleccionar ese bien y el usuario debe retirarlo o actualizar el borrador según las reglas existentes

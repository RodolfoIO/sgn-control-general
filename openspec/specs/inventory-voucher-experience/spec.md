# inventory-voucher-experience Specification

## Purpose

Definir una experiencia clara y contenida para crear, revisar e imprimir vales de inventario con el formato oficial SGN-FOR-13.

## Requirements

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
En las columnas de emisor y receptor, el sistema MUST mostrar el nombre del colaborador como información principal y su instalación como información secundaria. Este cambio SHALL conservar las mismas columnas, datos, acciones y criterios funcionales del listado.

#### Scenario: Consultar emisor y receptor
- **WHEN** un usuario visualiza una fila de la tabla de vales
- **THEN** identifica primero el nombre de cada colaborador y debajo su instalación con menor jerarquía visual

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

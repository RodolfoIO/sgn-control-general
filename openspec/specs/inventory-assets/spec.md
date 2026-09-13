# inventory-assets Specification

## Purpose

Definir el registro confiable de bienes inventariables, sus tipos y su situación vigente mediante altas masivas validadas y atómicas.

## Requirements

### Requirement: Administrar el catálogo de tipos de bien
El sistema SHALL permitir que un usuario autorizado cree y edite tipos de bien con nombre único, y MUST representar su retiro mediante un estado activo o inactivo en lugar de eliminarlos físicamente.

#### Scenario: Crear un tipo disponible
- **WHEN** un usuario autorizado registra un nombre que no pertenece a otro tipo
- **THEN** el sistema crea el tipo en estado activo y lo ofrece para nuevas altas de bienes

#### Scenario: Rechazar un nombre duplicado
- **WHEN** un usuario intenta crear o renombrar un tipo con el nombre de otro tipo existente
- **THEN** el sistema rechaza la operación sin modificar el catálogo

#### Scenario: Desactivar un tipo utilizado
- **WHEN** un usuario autorizado desactiva un tipo asociado a bienes existentes
- **THEN** el tipo deja de estar disponible para nuevas altas y permanece visible en los bienes ya registrados

### Requirement: Preparar un lote de bienes con datos comunes e individuales
El sistema SHALL permitir definir para un lote un tipo activo, una descripción común, una marca opcional, un modelo opcional, una requisición externa y una cantidad, y SHALL generar exactamente una fila por cada bien con número de inventario, serie opcional, valor, responsable e instalación individuales. Cada bien registrado SHALL conservar la marca y el modelo comunes del lote, normalizando los valores vacíos como ausencia de dato.

#### Scenario: Generar filas según la cantidad
- **WHEN** el usuario indica una cantidad válida para el lote
- **THEN** el sistema presenta esa cantidad de filas para capturar los datos individuales

#### Scenario: Conservar la referencia externa de requisición
- **WHEN** se registra el lote usando una requisición seleccionada de la API existente
- **THEN** cada bien conserva como referencia estable la clave mostrada, año, número global, correlativo y acción de esa requisición

#### Scenario: Registrar marca y modelo comunes
- **WHEN** el usuario proporciona una marca y un modelo al preparar el lote
- **THEN** todos los bienes del lote conservan ambos valores

#### Scenario: Omitir marca y modelo
- **WHEN** el usuario deja vacíos la marca o el modelo
- **THEN** el sistema permite registrar el lote y conserva esos campos sin un valor sustituto

### Requirement: Presentar un alta legible y responsiva
El sistema SHALL presentar el diálogo de alta con los datos comunes y los bienes individuales en secciones visualmente diferenciadas, espaciadas y adaptables al ancho disponible. La descripción común MUST capturarse mediante un área de texto multilínea que ocupe una fila completa de la sección común.

#### Scenario: Capturar una descripción extensa
- **WHEN** el usuario escribe una descripción que ocupa varias líneas
- **THEN** el diálogo conserva el texto completo en un área de texto sin comprimir los demás campos comunes

#### Scenario: Usar el alta en diferentes anchos
- **WHEN** el diálogo se abre en escritorio o en una pantalla estrecha
- **THEN** los campos y las filas de bienes se redistribuyen sin superponerse ni impedir la captura y revisión de sus valores

### Requirement: Registrar el lote completo de forma atómica
El sistema MUST validar todas las filas antes de persistir y SHALL crear todos los bienes del lote en una sola operación atómica, asignándoles un identificador común de grupo, la identidad del usuario autenticado como operador y la fecha de alta del sistema.

#### Scenario: Alta masiva válida
- **WHEN** todas las filas y los datos comunes cumplen las validaciones
- **THEN** el sistema registra todos los bienes con el mismo grupo de ingreso y atribuye la operación al usuario autenticado

#### Scenario: Error en una fila
- **WHEN** cualquier fila del lote incumple una validación o falla al persistirse
- **THEN** el sistema rechaza el lote completo y no deja bienes parciales

#### Scenario: Operador enviado por el cliente
- **WHEN** el cliente intenta indicar una identidad de operador diferente a la sesión autenticada
- **THEN** el sistema ignora esa identidad y registra al usuario autenticado

### Requirement: Validar los datos de cada bien
Cada bien MUST tener un número de inventario obligatorio y único al comparar sin diferencias de espacios ni mayúsculas, un valor obligatorio no negativo con precisión de dos decimales, un tipo activo, un responsable activo y una instalación activa. La serie SHALL ser opcional.

#### Scenario: Número de inventario equivalente ya registrado
- **WHEN** una fila contiene un número que solo difiere de otro existente por espacios o por mayúsculas y minúsculas
- **THEN** el sistema rechaza el lote completo por número de inventario duplicado

#### Scenario: Duplicado dentro del mismo lote
- **WHEN** dos filas del lote contienen números de inventario equivalentes
- **THEN** el sistema rechaza el lote completo sin registrar ninguna fila

#### Scenario: Valor inválido
- **WHEN** una fila omite el valor, usa un valor negativo o excede dos decimales
- **THEN** el sistema rechaza el lote completo e identifica la fila inválida

#### Scenario: Serie vacía
- **WHEN** una fila válida no contiene serie
- **THEN** el sistema registra el bien sin exigir un valor sustituto

#### Scenario: Catálogo inactivo
- **WHEN** el tipo común, el responsable o la instalación de cualquier fila está inactivo al confirmar el alta
- **THEN** el sistema rechaza el lote completo aunque el catálogo hubiera estado activo al abrir el formulario

### Requirement: Preservar los bienes y su situación vigente
El sistema MUST impedir la eliminación física de bienes. Un usuario con permiso de edición podrá corregir individualmente número, tipo, descripción, marca, modelo, serie, valor, responsable, instalación, requisición opcional y condición fungible mediante una RPC protegida, sin generar traslado histórico. La corrección MUST exigir número, tipo, descripción, valor, responsable e instalación activos; los nulos históricos podrán visualizarse y una requisición heredada podrá permanecer vacía.

#### Scenario: Intentar eliminar un bien
- **WHEN** un usuario intenta eliminar físicamente un bien registrado
- **THEN** el sistema deniega la operación y conserva sus datos e historiales

#### Scenario: Corregir una asignación heredada
- **WHEN** un usuario edita un bien heredado sin responsable desde el formulario autorizado
- **THEN** el sistema guarda responsable e instalación válidos sin crear un vale

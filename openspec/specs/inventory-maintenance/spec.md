# inventory-maintenance Specification

## Purpose

Definir el historial técnico de cada bien mediante registros corregibles de mantenimientos y reparaciones ya efectuados, sin pérdida de información.

## Requirements

### Requirement: Registrar trabajos técnicos realizados
El sistema SHALL permitir registrar para un bien existente un trabajo de tipo mantenimiento o reparación con fecha realizada, descripción, proveedor o taller, costo opcional, observaciones y evidencia digital opcional. La fecha MUST NOT ser futura y, cuando exista, el costo MUST ser no negativo.

#### Scenario: Registrar mantenimiento sin costo ni evidencia
- **WHEN** un usuario autorizado registra un trabajo ya realizado con fecha válida y omite costo y evidencia
- **THEN** el sistema guarda el mantenimiento asociado al bien

#### Scenario: Registrar reparación con todos los datos
- **WHEN** un usuario autorizado registra una reparación con proveedor o taller, costo no negativo, observaciones y evidencia válida
- **THEN** el sistema conserva todos los datos dentro del historial técnico del bien

#### Scenario: Trabajo con fecha futura
- **WHEN** la fecha realizada es posterior a la fecha actual
- **THEN** el sistema rechaza el registro

#### Scenario: Costo negativo
- **WHEN** el usuario proporciona un costo menor que cero
- **THEN** el sistema rechaza el registro

### Requirement: Validar la evidencia digital
Cuando se proporcione evidencia digital, el sistema MUST aceptar únicamente una URL HTTPS cuyo host pertenezca a OneDrive o SharePoint. La integración SHALL almacenar el enlace y MUST NOT intentar cargar archivos ni conectarse a Microsoft Graph.

#### Scenario: Evidencia permitida
- **WHEN** el usuario proporciona una URL HTTPS de OneDrive o SharePoint
- **THEN** el sistema guarda el enlace como evidencia del trabajo

#### Scenario: Evidencia no permitida
- **WHEN** el enlace usa otro protocolo o pertenece a otro proveedor
- **THEN** el sistema rechaza el enlace sin registrar datos parciales

### Requirement: Corregir registros sin eliminarlos
El sistema SHALL permitir que un usuario autorizado corrija los datos de un mantenimiento o reparación existente aplicando nuevamente todas las validaciones, y MUST impedir su eliminación física.

#### Scenario: Corregir un mantenimiento
- **WHEN** un usuario autorizado modifica un registro con datos válidos
- **THEN** el sistema guarda la corrección y mantiene el registro asociado al mismo bien

#### Scenario: Corrección inválida
- **WHEN** una corrección introduce fecha futura, costo negativo o evidencia no permitida
- **THEN** el sistema rechaza la corrección y conserva los valores anteriores

#### Scenario: Intentar eliminar un mantenimiento
- **WHEN** cualquier usuario intenta eliminar físicamente un registro técnico
- **THEN** el sistema deniega la operación y conserva el historial

### Requirement: Consultar el historial técnico
El sistema SHALL ofrecer una lista general de mantenimientos y reparaciones y SHALL incluir los trabajos de un bien dentro de su detalle, mostrando los datos registrados y la referencia del bien correspondiente.

#### Scenario: Consultar el historial técnico de un bien
- **WHEN** un usuario autorizado abre un bien que tiene trabajos registrados
- **THEN** el sistema muestra sus mantenimientos y reparaciones con los datos registrados y la referencia del bien

### Requirement: Filtrar bienes operativos

La búsqueda de bienes para registrar un trabajo SHALL aceptar término, instalación y tipo de bien opcionales y combinables, reiniciar la página al cambiar filtros y conservar la selección vigente.

#### Scenario: Consultar la lista general
- **WHEN** un usuario con permiso de visualización abre la página de mantenimientos
- **THEN** el sistema muestra los trabajos registrados con su bien, tipo, fecha, proveedor o taller, costo y evidencia disponible

#### Scenario: Consultar el detalle de un bien
- **WHEN** un usuario autorizado abre un bien que tiene trabajos registrados
- **THEN** el sistema muestra su historial técnico completo junto al historial de traslados

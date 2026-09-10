## MODIFIED Requirements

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

## ADDED Requirements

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

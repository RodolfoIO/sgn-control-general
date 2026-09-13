# inventory-search-and-reporting Specification

## Purpose

Definir consultas operativas consistentes para localizar bienes, revisar su trazabilidad y resumir existencias, valores y documentación pendiente.

## Requirements

### Requirement: Buscar bienes globalmente con paginación de servidor
El sistema SHALL permitir una búsqueda paginada en servidor por número de inventario, serie, descripción, marca, modelo, tipo, responsable vigente, instalación vigente o referencia de requisición, con un filtro adicional de bienes sin responsable, y SHALL devolver el total de coincidencias junto con la página solicitada.

#### Scenario: Buscar por cualquier campo soportado
- **WHEN** el usuario envía un término que coincide con cualquiera de los campos admitidos
- **THEN** el sistema devuelve los bienes coincidentes sin exigir que el cliente descargue el inventario completo

#### Scenario: Navegar entre páginas
- **WHEN** el total de coincidencias supera el tamaño de página solicitado
- **THEN** el sistema devuelve solo la página pedida y la información necesaria para navegar por el resultado completo

#### Scenario: Búsqueda sin coincidencias
- **WHEN** ningún bien coincide con el término y la página solicitados
- **THEN** el sistema devuelve una colección vacía válida y no presenta el resultado como un error

### Requirement: Mostrar la situación vigente y la última entrega
Cada resultado de búsqueda SHALL mostrar el número de inventario, descripción, marca y modelo cuando existan, tipo, responsable vigente, instalación vigente y última fecha de traslado confirmada. Cuando el bien no tenga movimientos, el sistema MUST mostrar “Sin traslados” y MUST NOT usar la fecha de alta como fecha de entrega.

#### Scenario: Bien trasladado varias veces
- **WHEN** un bien tiene múltiples movimientos confirmados
- **THEN** el resultado muestra como fecha de entrega la `fecha_traslado` más reciente

#### Scenario: Bien sin traslados
- **WHEN** un bien solo tiene su registro de alta
- **THEN** el resultado muestra “Sin traslados” aunque exista una fecha de creación

### Requirement: Consultar el detalle y los historiales completos de un bien
El sistema SHALL mostrar en el detalle de un bien sus datos de alta, incluida la marca y el modelo cuando existan, su situación vigente, la referencia externa de requisición, todos sus traslados confirmados y todos sus mantenimientos o reparaciones.

#### Scenario: Bien con múltiples historiales
- **WHEN** el usuario abre el detalle de un bien con varios traslados y trabajos técnicos
- **THEN** el sistema muestra la secuencia completa con fechas, orígenes, destinos, vales y datos técnicos asociados

#### Scenario: Bien sin movimientos ni mantenimientos
- **WHEN** el usuario abre un bien recién registrado
- **THEN** el sistema muestra sus datos vigentes y estados vacíos claros para ambos historiales

### Requirement: Presentar un resumen operativo del inventario
El sistema SHALL mostrar el total de bienes, el valor acumulado, la cantidad y el valor agrupados por tipo e instalación, los últimos traslados confirmados y los vales `trasladado` con documentación pendiente. Las agrupaciones por tipo e instalación se ordenarán por valor descendente, con nombre como desempate, y tendrán paginación independiente de veinte filas.

#### Scenario: Calcular agregados
- **WHEN** el usuario abre o actualiza el resumen operativo
- **THEN** el sistema calcula los totales y agrupaciones a partir de la situación vigente de los bienes

#### Scenario: Identificar documentación pendiente
- **WHEN** un vale ya fue trasladado pero le falta un hito documental o el enlace requerido para cerrar
- **THEN** el resumen lo incluye entre los vales con documentación pendiente

#### Scenario: Mostrar traslados recientes
- **WHEN** existen vales confirmados
- **THEN** el resumen presenta los últimos traslados ordenados por su fecha de traslado

### Requirement: Consultar el seguimiento general de vales
El sistema SHALL ofrecer un listado de vales con correlativo, estado, destino, fecha de traslado, avance de los tres hitos documentales y enlace disponible, de modo que los vales pendientes puedan identificarse y abrirse para seguimiento.

#### Scenario: Vale trasladado parcialmente documentado
- **WHEN** un vale tiene uno o dos hitos documentales completados
- **THEN** el listado muestra el avance existente, los hitos pendientes y el estado `trasladado`

#### Scenario: Vale cerrado o anulado
- **WHEN** el listado contiene vales en estados terminales
- **THEN** el sistema distingue `cerrado` de `anulado` y no los presenta como operaciones editables

### Requirement: Reflejar mutaciones confirmadas en todas las consultas afectadas
Después de completar una mutación, el sistema MUST actualizar o invalidar el resumen, las búsquedas, los listados y el detalle afectados para que una consulta posterior no conserve una situación anterior como vigente.

#### Scenario: Confirmar un traslado desde un detalle abierto
- **WHEN** termina correctamente la confirmación de un vale
- **THEN** la siguiente consulta del bien, la búsqueda, el listado de vales y el resumen reflejan la nueva ubicación, responsable, movimiento y estado

#### Scenario: Fallar una mutación atómica
- **WHEN** una alta, traslado o corrección falla y se revierte
- **THEN** las consultas continúan mostrando el último estado confirmado y no datos parciales optimistas

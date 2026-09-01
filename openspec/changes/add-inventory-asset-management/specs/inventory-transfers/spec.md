## Purpose

Definir un flujo auditable de vales que traslade varios bienes de forma concurrentemente segura y complete después su seguimiento documental.

## ADDED Requirements

### Requirement: Crear vales con correlativo anual único
El sistema SHALL crear cada vale en estado `borrador` con un correlativo anual de formato `SGN-NNN-AAAA`, generado de forma transaccional y sin duplicados aunque existan solicitudes concurrentes. Un correlativo asignado MUST NOT reutilizarse si el vale se anula.

#### Scenario: Primer vale del año
- **WHEN** se crea el primer vale de un año sin correlativos previos
- **THEN** el sistema le asigna `SGN-001-AAAA`

#### Scenario: Creaciones concurrentes
- **WHEN** dos usuarios crean vales al mismo tiempo para el mismo año
- **THEN** el sistema asigna correlativos distintos y consecutivos sin duplicarlos

#### Scenario: Vale anulado
- **WHEN** se anula un borrador que ya tiene correlativo y luego se crea otro vale
- **THEN** el nuevo vale recibe el siguiente correlativo y no reutiliza el anulado

### Requirement: Componer un borrador con múltiples bienes y destino común
El sistema SHALL permitir seleccionar varios bienes una sola vez por vale y definir para todos un responsable de destino, una instalación de destino y los demás datos comunes del traslado. Para cada bien, el vale MUST conservar una copia inmutable del responsable y la instalación de origen vigentes al incorporarlo.

#### Scenario: Agregar bienes con orígenes diferentes
- **WHEN** el usuario agrega varios bienes vigentes a un borrador y define un destino común
- **THEN** el sistema conserva el origen individual de cada bien y aplica el mismo destino propuesto a todos

#### Scenario: Bien repetido en el vale
- **WHEN** el usuario intenta agregar dos veces el mismo bien a un borrador
- **THEN** el sistema rechaza la duplicación sin alterar los demás bienes seleccionados

#### Scenario: Traslado sin cambio efectivo
- **WHEN** el responsable y la instalación de destino coinciden con los valores de origen de un bien
- **THEN** el sistema impide guardar o confirmar el vale hasta que cambie al menos uno de esos valores

### Requirement: Editar o anular únicamente vales en borrador
El sistema SHALL permitir modificar la composición y los datos de destino, o anular el vale, únicamente mientras se encuentre en estado `borrador`. La anulación SHALL conservar el vale y su correlativo con estado `anulado`.

#### Scenario: Editar un borrador
- **WHEN** un usuario autorizado modifica bienes o destino de un vale en estado `borrador`
- **THEN** el sistema guarda la nueva composición después de validar bienes únicos, orígenes y cambio efectivo

#### Scenario: Anular un borrador
- **WHEN** un usuario autorizado anula un vale en estado `borrador`
- **THEN** el sistema cambia su estado a `anulado`, conserva su información y no cambia ningún bien

#### Scenario: Modificar un vale posterior al borrador
- **WHEN** el usuario intenta editar o anular un vale `trasladado`, `cerrado` o `anulado`
- **THEN** el sistema rechaza la operación

### Requirement: Confirmar un traslado de forma atómica
El sistema MUST confirmar únicamente vales en `borrador` con una fecha de traslado y MUST verificar bajo bloqueo que cada bien conserva el responsable y la instalación de origen guardados en el vale. Si todos coinciden, el sistema SHALL registrar los movimientos, actualizar la situación vigente de todos los bienes y cambiar el vale a `trasladado` dentro de una sola transacción.

#### Scenario: Confirmación válida
- **WHEN** se confirma un borrador cuyos bienes mantienen el origen esperado
- **THEN** el sistema registra un movimiento por bien con la fecha de traslado, actualiza responsable e instalación vigentes y deja el vale en estado `trasladado`

#### Scenario: Origen obsoleto por otro traslado
- **WHEN** al confirmar al menos un bien ya no tiene el responsable o la instalación de origen guardados en el borrador
- **THEN** el sistema rechaza toda la confirmación y no crea movimientos ni actualiza bienes parcialmente

#### Scenario: Dos vales compiten por el mismo origen
- **WHEN** dos vales intentan confirmar concurrentemente el traslado del mismo bien desde el mismo estado de origen
- **THEN** solo uno puede confirmarse y el otro falla sin dejar cambios parciales

### Requirement: Mantener inmutable un traslado confirmado
Después de confirmar un vale, el sistema MUST impedir que se editen o eliminen sus movimientos, orígenes, destinos o fecha de traslado. Una corrección de custodia o ubicación SHALL realizarse mediante un nuevo vale que represente el traslado inverso o correctivo.

#### Scenario: Corregir un traslado confirmado
- **WHEN** un usuario detecta que un traslado confirmado debe revertirse
- **THEN** el sistema conserva el vale original y permite registrar la corrección mediante un nuevo vale

### Requirement: Dar seguimiento documental en orden
Para un vale `trasladado`, el sistema SHALL permitir registrar progresivamente la fecha de envío digital, la fecha de recepción física y la fecha de entrega a Compras. Cada hito posterior MUST tener sus hitos anteriores y las fechas MUST mantener ese orden cronológico.

#### Scenario: Seguimiento parcial válido
- **WHEN** el usuario registra uno o más hitos consecutivos con fechas ordenadas
- **THEN** el sistema conserva el vale en estado `trasladado` con el avance documental disponible

#### Scenario: Hito sin predecesor
- **WHEN** el usuario registra recepción física sin envío digital, o entrega a Compras sin los hitos anteriores
- **THEN** el sistema rechaza la actualización documental

#### Scenario: Fechas desordenadas
- **WHEN** una fecha documental es anterior a la del hito que la precede
- **THEN** el sistema rechaza la actualización y conserva los datos anteriores

### Requirement: Cerrar únicamente vales con documentación completa
El sistema MUST permitir cerrar un vale `trasladado` solo cuando tenga los tres hitos documentales y un enlace HTTPS válido cuyo host pertenezca a OneDrive o SharePoint. El cierre SHALL cambiar el estado a `cerrado` sin modificar nuevamente la situación de los bienes.

#### Scenario: Cierre completo
- **WHEN** un vale trasladado tiene fechas documentales ordenadas y un enlace HTTPS de OneDrive o SharePoint
- **THEN** el sistema cambia el vale a `cerrado` y conserva el traslado previamente confirmado

#### Scenario: Cierre incompleto
- **WHEN** falta cualquier hito documental o el enlace requerido
- **THEN** el sistema impide cerrar el vale y lo conserva en estado `trasladado`

#### Scenario: Enlace no permitido
- **WHEN** el enlace no usa HTTPS o su host no pertenece a OneDrive ni SharePoint
- **THEN** el sistema rechaza el enlace y no cierra el vale


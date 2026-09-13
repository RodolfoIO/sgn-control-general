# inventory-transfers Specification

## Purpose

Definir un flujo auditable de vales que traslade varios bienes de forma concurrentemente segura y complete después su seguimiento documental.

## Requirements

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

### Requirement: Componer un borrador con emisor, receptor y múltiples bienes
El sistema SHALL exigir un emisor y un receptor activos y distintos para cada vale. La instalación de origen y destino se inicializa desde la instalación vigente de cada responsable, pero el usuario puede elegir cualquier instalación activa. Después de seleccionar emisor e instalación de origen, el sistema SHALL ofrecer únicamente los bienes cuyo responsable e instalación vigentes coincidan con ese par y SHALL permitir elegir uno o varios una sola vez. El vale MUST conservar una sola vez en su cabecera el responsable y la instalación de origen aplicables a todos sus bienes.

#### Scenario: Seleccionar un emisor
- **WHEN** el usuario selecciona un emisor activo con instalación vigente
- **THEN** el sistema muestra su instalación de origen automáticamente y limita los bienes disponibles a los que actualmente pertenecen a ese emisor y esa instalación

#### Scenario: Seleccionar un receptor
- **WHEN** el usuario selecciona un receptor activo distinto del emisor y con instalación vigente
- **THEN** el sistema muestra automáticamente la instalación de destino del receptor

#### Scenario: Intentar mezclar orígenes
- **WHEN** el cliente intenta agregar un bien cuyo responsable o instalación vigente no coincide con el emisor
- **THEN** el sistema rechaza íntegramente el borrador sin incorporar bienes de otro origen

#### Scenario: Bien repetido en el vale
- **WHEN** el usuario intenta agregar dos veces el mismo bien a un borrador
- **THEN** el sistema rechaza la duplicación sin alterar los demás bienes seleccionados

#### Scenario: Emisor y receptor iguales
- **WHEN** el usuario selecciona al mismo colaborador como emisor y receptor
- **THEN** el sistema impide guardar o confirmar el vale

#### Scenario: Cambiar el emisor del borrador
- **WHEN** el usuario cambia el emisor después de haber seleccionado bienes
- **THEN** el sistema limpia los bienes incompatibles y vuelve a cargar únicamente los bienes del nuevo emisor y su instalación

#### Scenario: Colaborador sin instalación vigente
- **WHEN** el emisor o el receptor no tiene una instalación activa asociada
- **THEN** el sistema impide guardar el vale e informa que el colaborador no dispone de una instalación válida

### Requirement: Editar o anular únicamente vales en borrador
El sistema SHALL permitir modificar la composición y los datos de destino, o anular el vale, únicamente mientras se encuentre en estado `borrador`. La anulación SHALL conservar el vale y su correlativo con estado `anulado`.

#### Scenario: Editar un borrador
- **WHEN** un usuario autorizado modifica bienes o destino de un vale en estado `borrador`
- **THEN** el sistema guarda la nueva composición después de validar emisor, receptor, instalaciones derivadas, origen único y bienes únicos

#### Scenario: Anular un borrador
- **WHEN** un usuario autorizado anula un vale en estado `borrador`
- **THEN** el sistema cambia su estado a `anulado`, conserva su información y no cambia ningún bien

#### Scenario: Modificar un vale posterior al borrador
- **WHEN** el usuario intenta editar o anular un vale `trasladado`, `cerrado` o `anulado`
- **THEN** el sistema rechaza la operación

### Requirement: Confirmar un traslado de forma atómica
El sistema MUST confirmar únicamente vales en `borrador` con una fecha de traslado y MUST verificar bajo bloqueo que el emisor y el receptor continúan activos en las instalaciones guardadas y que cada bien conserva el responsable y la instalación de origen del emisor. Si todos coinciden, el sistema SHALL registrar los movimientos, actualizar la situación vigente de todos los bienes con el receptor y su instalación, y cambiar el vale a `trasladado` dentro de una sola transacción.

#### Scenario: Confirmación válida
- **WHEN** se confirma un borrador cuyos bienes mantienen el origen esperado
- **THEN** el sistema registra un movimiento por bien con la fecha de traslado, actualiza responsable e instalación vigentes y deja el vale en estado `trasladado`

#### Scenario: Origen obsoleto por otro traslado
- **WHEN** al confirmar al menos un bien ya no tiene el responsable o la instalación de origen guardados en el borrador
- **THEN** el sistema rechaza toda la confirmación y no crea movimientos ni actualiza bienes parcialmente

#### Scenario: Instalación del colaborador modificada
- **WHEN** la instalación vigente del emisor o receptor ya no coincide con la guardada en el borrador
- **THEN** el sistema rechaza toda la confirmación como borrador obsoleto y exige actualizarlo antes de continuar

#### Scenario: Dos vales compiten por el mismo origen
- **WHEN** dos vales intentan confirmar concurrentemente el traslado del mismo bien desde el mismo estado de origen
- **THEN** solo uno puede confirmarse y el otro falla sin dejar cambios parciales

### Requirement: Mantener inmutable un traslado confirmado
Después de confirmar un vale, el sistema MUST impedir que se editen o eliminen sus movimientos, orígenes, destinos o fecha de traslado. Una corrección de custodia o ubicación SHALL realizarse mediante un nuevo vale que represente el traslado inverso o correctivo.

#### Scenario: Corregir un traslado confirmado
- **WHEN** un usuario detecta que un traslado confirmado debe revertirse
- **THEN** el sistema conserva el vale original y permite registrar la corrección mediante un nuevo vale

### Requirement: Dar seguimiento documental en orden
Para un vale `trasladado`, el sistema SHALL permitir registrar progresivamente la fecha de envío digital, la fecha de recepción física y la fecha de entrega a Inventario. Cada hito posterior MUST tener sus hitos anteriores y las fechas MUST mantener ese orden cronológico.

#### Scenario: Seguimiento parcial válido
- **WHEN** el usuario registra uno o más hitos consecutivos con fechas ordenadas
- **THEN** el sistema conserva el vale en estado `trasladado` con el avance documental disponible

#### Scenario: Hito sin predecesor
- **WHEN** el usuario registra recepción física sin envío digital, o entrega a Inventario sin los hitos anteriores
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

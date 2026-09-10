## ADDED Requirements

### Requirement: Conservar las observaciones del formulario
Cada vale SHALL admitir observaciones opcionales en su cabecera. El sistema MUST normalizar un texto vacío como ausencia de observaciones, SHALL permitir modificarlo únicamente mientras el vale esté en `borrador` y MUST conservarlo sin cambios después de confirmar el traslado.

#### Scenario: Crear un borrador con observaciones
- **WHEN** un usuario crea un vale con texto de observaciones
- **THEN** el sistema guarda el texto normalizado en la cabecera y lo devuelve al consultar el detalle

#### Scenario: Confirmar un vale con observaciones
- **WHEN** se confirma un borrador que contiene observaciones
- **THEN** el sistema conserva ese texto para su consulta e impresión posterior

#### Scenario: Omitir observaciones
- **WHEN** el usuario crea o edita un borrador con las observaciones vacías
- **THEN** el sistema guarda el campo como nulo y el vale sigue siendo válido

### Requirement: La fecha de traslado representa también el envío digital
Cada vale confirmado MUST utilizar `fecha_traslado` como única fuente de verdad para la fecha del movimiento y del envío digital. El sistema SHALL registrar esa fecha al confirmar el borrador y MUST NOT solicitar, almacenar ni exponer una `fecha_envio_digital` independiente.

#### Scenario: Confirmar y enviar digitalmente un vale
- **WHEN** un usuario autorizado confirma un borrador con una fecha de traslado válida
- **THEN** el sistema ejecuta el traslado, considera enviado digitalmente el vale en esa misma fecha y no requiere un segundo registro de fecha

#### Scenario: Consultar el progreso documental
- **WHEN** se consulta un vale trasladado o cerrado
- **THEN** el progreso utiliza `fecha_traslado` como primer hito y no devuelve un campo separado de envío digital

#### Scenario: Normalizar vales existentes
- **WHEN** se migra un vale que ya contiene `fecha_traslado` y una `fecha_envio_digital` separada
- **THEN** el sistema conserva `fecha_traslado` como fecha autoritativa, preserva los demás hitos y deja de almacenar o exponer `fecha_envio_digital`

### Requirement: Actualizar el seguimiento documental de forma incremental
Para un vale `trasladado`, el sistema SHALL permitir guardar una sola fecha o enlace documental por operación sin exigir que los hitos posteriores estén completos. Cada actualización MUST preservar los valores no incluidos, MUST mantener el orden `fecha_traslado`, recepción física y entrega a Inventario, y SHALL admitir el enlace documental únicamente después de registrar ambas fechas de seguimiento.

#### Scenario: Guardar solamente la recepción física
- **WHEN** un usuario registra una fecha de recepción física igual o posterior a `fecha_traslado` y guarda el avance
- **THEN** el sistema conserva la recepción física, mantiene sin cambios los demás campos y deja el vale en estado `trasladado`

#### Scenario: Guardar después la entrega a Inventario
- **WHEN** el vale ya tiene recepción física y el usuario registra una fecha de entrega a Inventario igual o posterior
- **THEN** el sistema conserva ambos hitos, mantiene sin cambios el enlace pendiente y deja el vale en estado `trasladado`

#### Scenario: Guardar finalmente el enlace documental
- **WHEN** el vale ya tiene las dos fechas de seguimiento y el usuario registra un enlace HTTPS válido de OneDrive o SharePoint
- **THEN** el sistema conserva las fechas existentes y guarda únicamente el enlace documental enviado

#### Scenario: Omitir un predecesor requerido
- **WHEN** se intenta registrar entrega a Inventario sin recepción física o guardar el enlace sin las dos fechas de seguimiento
- **THEN** el sistema rechaza la actualización y conserva todos los hitos previamente guardados

#### Scenario: Corregir un hito existente
- **WHEN** un usuario autorizado actualiza una sola fecha ya registrada con un valor que conserva el orden cronológico
- **THEN** el sistema reemplaza únicamente ese hito y preserva los otros valores del vale

#### Scenario: Enviar un valor vacío como campo no modificado
- **WHEN** una actualización incremental no incluye un hito o enlace
- **THEN** el sistema conserva el valor almacenado y no lo convierte implícitamente en nulo

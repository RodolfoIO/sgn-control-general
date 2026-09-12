## MODIFIED Requirements

### Requirement: La fecha de traslado representa también el envío digital
Cada vale confirmado MUST utilizar `fecha_traslado` como única fuente de verdad para la fecha del movimiento y del envío digital. El sistema SHALL registrar esa fecha automáticamente al obtener confirmación de un envío de correo exitoso y MUST NOT solicitar al usuario, almacenar ni exponer una `fecha_envio_digital` independiente. La confirmación del traslado MUST seguir validando bajo bloqueo el estado vigente de cada bien y SHALL abortar toda actualización de datos si algún origen cambió.

#### Scenario: Confirmar y enviar digitalmente un vale
- **WHEN** un usuario autorizado envía un borrador válido y el servicio de correo confirma la entrega de la solicitud
- **THEN** el sistema ejecuta el traslado, registra la fecha actual en `fecha_traslado`, considera enviado digitalmente el vale en esa misma fecha y no requiere un segundo registro de fecha

#### Scenario: Fallar antes de confirmar el correo
- **WHEN** el servicio de correo no confirma el envío de un borrador
- **THEN** el sistema conserva el vale y sus bienes en su estado previo sin registrar `fecha_traslado`

#### Scenario: Consultar el progreso documental
- **WHEN** se consulta un vale trasladado o cerrado
- **THEN** el progreso utiliza `fecha_traslado` como primer hito y no devuelve un campo separado de envío digital

#### Scenario: Reenviar un vale trasladado
- **WHEN** un usuario autorizado solicita un nuevo envío de un vale ya trasladado con una nueva clave de idempotencia
- **THEN** el sistema registra un nuevo intento de correo y, al confirmarse, lo marca enviado sin volver a mover bienes ni modificar `fecha_traslado`

#### Scenario: Normalizar vales existentes
- **WHEN** se migra un vale que ya contiene `fecha_traslado` y una `fecha_envio_digital` separada
- **THEN** el sistema conserva `fecha_traslado` como fecha autoritativa, preserva los demás hitos y deja de almacenar o exponer `fecha_envio_digital`

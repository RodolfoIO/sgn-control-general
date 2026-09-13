# inventory-voucher-email-delivery Specification

## Purpose

Permite entregar digitalmente un vale de inventario al receptor con información institucional, copias controladas y una confirmación fiable del traslado.

## Requirements

### Requirement: Preparar destinatarios de correo para un vale
Al abrir el envío de un vale en borrador, el sistema MUST mostrar un diálogo con las direcciones disponibles del receptor y los colaboradores vinculados al vale. Para cada colaborador, MUST preferir `rrhh.contacto.correo_institucional` y, únicamente si este está ausente, MUST ofrecer `correo_personal`. El correo resuelto del receptor MUST quedar seleccionado como destinatario principal por defecto. El usuario MUST poder elegir direcciones sugeridas, escribir una o más direcciones válidas adicionales y agregar destinatarios en CC.

#### Scenario: El receptor tiene correo institucional
- **WHEN** un usuario abre el diálogo de envío y el receptor tiene correo institucional
- **THEN** el sistema muestra y selecciona esa dirección como destinatario principal predeterminado

#### Scenario: El receptor solo tiene correo personal
- **WHEN** un usuario abre el diálogo de envío y el receptor no tiene correo institucional pero sí correo personal
- **THEN** el sistema ofrece y selecciona el correo personal como alternativa predeterminada

#### Scenario: Agregar una copia externa
- **WHEN** el usuario escribe una dirección válida que no figura entre las sugeridas y la agrega a CC
- **THEN** el sistema la conserva como copia para el envío junto con las direcciones seleccionadas

#### Scenario: Falta una dirección principal válida
- **WHEN** el usuario intenta enviar sin al menos un destinatario principal con formato válido
- **THEN** el sistema impide el envío e indica que debe agregar un correo de destino válido

### Requirement: Entregar el vale mediante correo institucional
El sistema MUST enviar el vale solamente a través de un servicio de servidor autorizado y MUST mantener la credencial del proveedor de correo fuera del navegador. El mensaje MUST incluir el logotipo institucional, la identificación y descripción del vale, una tabla de los bienes trasladados, un saludo al receptor y la instrucción de enviar el vale original cuando exista un envío o comisión desde su instalación hacia el Palacio de los Deportes. El mensaje MUST adjuntar el PDF del vale y MUST incluir siempre `jose.ruiz@cdag.com.gt` en CC, sin permitir que el usuario lo quite.

#### Scenario: Envío completo y exitoso
- **WHEN** un usuario autorizado envía un vale con destinatarios válidos y el proveedor confirma el envío
- **THEN** cada destinatario principal y en copia recibe el mensaje institucional con la tabla y el PDF, incluyendo a `jose.ruiz@cdag.com.gt` en CC

#### Scenario: El proveedor rechaza el envío
- **WHEN** el proveedor de correo devuelve un error o una respuesta sin confirmación de éxito
- **THEN** el sistema informa que el correo no fue enviado y no registra el traslado del vale

### Requirement: Registrar el traslado tras el envío confirmado
El sistema MUST permitir el envío inicial de vales en `borrador` que contengan datos y bienes válidos. Al obtener una confirmación exitosa del proveedor, MUST registrar automáticamente la fecha actual como `fecha_traslado`, trasladar los bienes y cambiar el vale a `trasladado`; no SHALL solicitar una fecha manual. Un vale `trasladado` MAY enviarse nuevamente por correo mediante un intento nuevo, pero ese reenvío MUST NOT mover bienes ni modificar su fecha. Si el vale cambió a un estado no enviable antes de completar la operación, el sistema MUST rechazar la entrega y no duplicar el traslado.

#### Scenario: Confirmar por envío de correo
- **WHEN** el proveedor confirma el envío de un vale en borrador válido
- **THEN** el sistema registra automáticamente la fecha del día, actualiza los bienes y deja el vale en estado `trasladado`

#### Scenario: Reenviar un vale trasladado
- **WHEN** un usuario autorizado confirma el reenvío de un vale trasladado
- **THEN** los destinatarios reciben el correo y PDF, se registra un nuevo intento enviado y se conservan los bienes y `fecha_traslado` existentes

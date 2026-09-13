## ADDED Requirements

### Requirement: Generar un PDF oficial para la entrega digital
El sistema SHALL generar un PDF descargable y adjuntable del formulario SGN-FOR-13 para un vale válido, independientemente de que el usuario lo envíe por correo. El archivo MUST contener la misma información oficial de la vista imprimible, identificarse de forma legible con el correlativo del vale y no MUST incluir controles propios de la aplicación.

#### Scenario: Consultar el PDF sin enviar correo
- **WHEN** un usuario abre la acción de PDF de un vale en borrador o trasladado
- **THEN** el sistema genera y muestra el PDF oficial sin solicitar ni registrar un envío de correo

#### Scenario: Adjuntar un vale listo para enviar
- **WHEN** el usuario confirma el envío de un vale válido desde el diálogo de correo
- **THEN** el sistema genera el PDF oficial del vale y lo incorpora como adjunto de la entrega digital

#### Scenario: Fallar al generar el documento
- **WHEN** el sistema no puede generar el PDF antes de solicitar el envío
- **THEN** no solicita el correo ni registra el traslado y comunica el error al usuario

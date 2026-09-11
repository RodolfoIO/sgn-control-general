## ADDED Requirements

### Requirement: Generar un PDF oficial para la entrega digital
El sistema SHALL generar un PDF descargable y adjuntable del formulario SGN-FOR-13 para un vale válido al preparar su envío digital. El archivo MUST contener la misma información oficial de la vista imprimible, identificarse de forma legible con el correlativo del vale y no MUST incluir controles propios de la aplicación.

#### Scenario: Adjuntar un vale listo para enviar
- **WHEN** el usuario confirma el envío de un vale válido desde el diálogo de correo
- **THEN** el sistema genera el PDF oficial del vale y lo incorpora como adjunto de la entrega digital

#### Scenario: Fallar al generar el documento
- **WHEN** el sistema no puede generar el PDF antes de solicitar el envío
- **THEN** no solicita el correo ni registra el traslado y comunica el error al usuario

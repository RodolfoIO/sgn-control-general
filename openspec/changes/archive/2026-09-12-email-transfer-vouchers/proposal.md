## Why

Los vales de traslado confirmados se imprimen y se controlan dentro de la aplicación, pero no cuentan con un envío digital trazable hacia el receptor. Se necesita notificar al colaborador con el documento y detalle de los bienes, registrando el traslado solamente cuando el correo haya sido enviado correctamente.

## What Changes

- Incorporar una acción de envío y reenvío por correo para vales de inventario, con un diálogo para elegir el destinatario y agregar copias, sin duplicar el traslado de bienes.
- Sugerir los correos institucionales de los colaboradores relacionados con el vale; usar el correo personal únicamente como alternativa cuando el institucional no exista, y permitir escribir direcciones adicionales válidas.
- Implementar una Edge Function de Supabase que autorice al usuario, recupere los datos confiables del vale, genere el mensaje institucional y entregue el PDF y la solicitud al API de Google Apps Script sin exponer su API key al navegador.
- Permitir consultar el PDF oficial del vale sin enviar correo y adjuntarlo al envío, junto con una tabla de sus bienes e instrucciones para remitir el original cuando exista envío o comisión hacia el Palacio de los Deportes.
- Copiar siempre a `jose.ruiz@cdag.com.gt` y actualizar la fecha de traslado y el estado del vale de forma atómica solamente tras la confirmación exitosa del proveedor de correo.

## Capabilities

### New Capabilities

- `inventory-voucher-email-delivery`: Selección de destinatarios, envío institucional seguro del vale y confirmación del traslado tras una entrega exitosa del correo.

### Modified Capabilities

- `inventory-voucher-data-model`: La fecha de traslado deja de registrarse manualmente al confirmar y pasa a ser el hito creado por un envío digital exitoso.
- `inventory-voucher-experience`: El vale en borrador debe poder entregarse mediante el diálogo de correo y su representación oficial debe poder adjuntarse como PDF.

## Impact

- Afecta la página, diálogos, hooks, consultas y tipos de vales de inventario en el frontend.
- Añade una migración/RPC de Supabase y una Edge Function protegida con secretos para la URL y API key de Google Apps Script.
- Usa `rrhh.contacto` y colaboradores para resolver direcciones, el logo existente `public/LOGO-CDAG.png`, y el endpoint externo de correo proporcionado.

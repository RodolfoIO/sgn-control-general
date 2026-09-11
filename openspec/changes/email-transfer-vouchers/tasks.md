## 1. Modelo y autorización de entrega

- [ ] 1.1 Crear la migración para registrar y reservar intentos idempotentes de envío de vales, con estados, restricciones y permisos mínimos; verificar que las migraciones aplican en una base local limpia.
- [ ] 1.2 Implementar las operaciones protegidas para resolver contactos con preferencia institucional, reservar un borrador y completar/fallar un intento sin permitir traslados concurrentes; verificar con consultas/RPC que un vale sin correo confirmado sigue en borrador y que un intento exitoso lo traslada una sola vez.
- [ ] 1.3 Adaptar la confirmación actual de vales para que no pueda registrar `fecha_traslado` desde una fecha escrita manualmente y conserve las validaciones de bienes bajo bloqueo; verificar los casos de origen modificado y vale ya trasladado.

## 2. Servicio de correo en Supabase

- [ ] 2.1 Crear la Edge Function autenticada de entrega de vales, incluyendo validación de JWT, permiso de inventario, ID de vale, correos, PDF base64, MIME, tamaño e idempotency key; verificar respuestas de autorización, validación y éxito con solicitudes de prueba.
- [ ] 2.2 Implementar en la función la carga confiable del vale/bienes, normalización y deduplicación de destinatarios, y el agregado obligatorio del correo del operador que genera el vale en CC; verificar que una solicitud manipulada no puede omitir esa copia ni incluir direcciones inválidas.
- [ ] 2.3 Construir el HTML institucional con logo CDAG, identificación/descripción, tabla de bienes, saludo e instrucción de envío del original, y mapear el PDF al formato de adjunto de Apps Script; verificar el cuerpo y el adjunto contra una solicitud capturada de prueba.
- [ ] 2.4 Configurar el cliente de Apps Script con secretos de entorno, interpretar `success` del JSON como resultado autoritativo y completar o fallar el intento apropiadamente; verificar simulaciones de éxito, error de API key y respuesta HTTP engañosa con `success: false`.
- [ ] 2.5 Documentar las variables secretas requeridas y el procedimiento de despliegue de la función sin incluir credenciales; verificar que no se añade ningún secreto al repositorio ni a variables `VITE_*`.

## 3. Documento PDF y experiencia de envío

- [ ] 3.1 Extraer o crear un modelo/componente reutilizable del formato SGN-FOR-13 y generar un PDF tamaño carta para el vale en borrador con la fecha automática de envío; verificar que contiene correlativo, partes, bienes, observaciones y no muestra controles de la aplicación.
- [ ] 3.2 Implementar el diálogo de envío desde la lista de vales para cargar y seleccionar el correo preferido del receptor, sugerir contactos, permitir direcciones manuales y CC, y mostrar la copia fija; verificar institucional, respaldo personal, ausencia de correo y destinatario externo.
- [ ] 3.3 Sustituir la acción de confirmación con fecha manual por la generación del PDF y la invocación de la Edge Function, mostrando estados de carga, éxito y error; verificar que la fecha se registra automáticamente solo tras la respuesta exitosa.
- [ ] 3.4 Invalidar y actualizar las consultas de listado, detalle y seguimiento después de un envío exitoso, conservando impresión y documentación para vales trasladados; verificar el flujo completo desde borrador hasta el diálogo de seguimiento.

## 4. Validación integral

- [ ] 4.1 Ejecutar `npm run lint` y corregir los errores introducidos; verificar que el comando finaliza correctamente.
- [ ] 4.2 Ejecutar `npm run build` y corregir los errores de tipos o empaquetado; verificar que el build de producción finaliza correctamente.
- [ ] 4.3 Probar manualmente un envío con un buzón de prueba y un vale de varios bienes, comprobando destinatario predeterminado, CC fijo, diseño del correo, tabla, PDF, fecha automática y ausencia de duplicados al reintentar.

# Entrega de vales por correo

Configurar estos secretos antes del despliegue, sin agregarlos a `.env` del frontend ni a variables `VITE_*`:

- `GOOGLE_APPS_SCRIPT_URL`: URL del Web App de Apps Script.
- `GOOGLE_APPS_SCRIPT_API_KEY`: misma clave guardada como `EMAIL_API_KEY` en Apps Script.
- `APP_PUBLIC_URL` (opcional): URL pública que sirve `LOGO-CDAG.png`.
- `EMAIL_SENDER_NAME` y `EMAIL_REPLY_TO` (opcionales): identidad y respuesta del mensaje.

Despliegue:

```sh
npx supabase secrets set --env-file supabase/functions/enviar-vale-inventario/.env.production
npx supabase functions deploy enviar-vale-inventario
```

El archivo de secretos debe mantenerse fuera del repositorio. La función exige JWT de usuario y el permiso `vales de inventario: editar`.

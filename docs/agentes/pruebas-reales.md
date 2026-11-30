# Antes de las pruebas reales (para el dueño del proyecto)

Tener el código en `main` **no** deja el asistente funcionando. Faltan los pasos de abajo, que
necesitan acceso al proyecto de Supabase y una llave de DeepSeek. No se ha probado contra
producción ni con el modelo real: las pruebas existentes usan el proveedor simulado y datos
sintéticos.

## 0. Decisiones previas

- [ ] Autorizar por escrito que DeepSeek reciba el esquema de las vistas y los resultados de las
      consultas con datos reales (`F1-T1`, ver
      [gobernanza](arquitectura/04-gobernanza-y-seguridad.md#política-de-datos-y-proveedores-externos)).
- [ ] Crear el proyecto y la llave en DeepSeek; configurar un límite de gasto y revisar sus
      términos vigentes de uso de datos.
- [ ] Revisar D-026 (quién ve la bitácora) y D-027 (instalaciones para el asistente) en
      [decisiones.md](decisiones.md).
- [ ] Si es posible, probar primero en un proyecto de Supabase de ensayo y no en producción.

## 1. Base de datos

Haz una copia de seguridad antes. Las primeras migraciones del asistente tienen fecha anterior a
las últimas de `main`, así que hace falta `--include-all`. Revisa la lista antes de aplicar.

```bash
supabase link --project-ref <ref-del-proyecto>
```

```bash
supabase db push --include-all --dry-run
```

```bash
supabase db push --include-all
```

Deben aparecer las migraciones `20261115*`, `20261127*`, `20261128*` y `20261129170000*`. Si
la lista incluye otras que no esperas, detente.

Comprueba además que el `statement_timeout` del rol `authenticated` esté entre 1 ms y 30 s; si no,
la consulta del asistente se niega a ejecutar (D-017):

```sql
select rolconfig from pg_roles where rolname = 'authenticated';
```

## 2. Función `chat`

`chat` usa `verify_jwt = false` en el gateway para que el preflight `OPTIONS` del navegador
pueda llegar a CORS. La propia función valida cada `POST` contra GoTrue y el permiso `asistente`;
no quites esa validación. Si desarrollas desde `http://localhost:5173` contra Supabase alojado,
configura temporalmente `ALLOWED_ORIGIN=http://localhost:5173` en ese proyecto. Para permitir
también el sitio publicado, usa el origen real del sitio en el entorno de producción o implementa
una lista explícita de orígenes permitidos; no uses `*`.

El sitio actual se sirve desde `https://sgn-control-general.netlify.app`; configura el secreto
`ALLOWED_ORIGIN` de la Edge Function exactamente con ese origen (sin `/` al final). Si se cambia
el dominio de Netlify, actualiza el secreto al nuevo origen y vuelve a desplegar `chat`. Si el
desarrollo local también necesita acceder al mismo proyecto, implementa una lista explícita de
orígenes permitidos antes de sustituir el secreto por localhost.

| Secreto | Valor | Si falta |
|---|---|---|
| `LLM_PROVIDER` | `deepseek` | Responde con el proveedor **simulado** |
| `DEEPSEEK_API_KEY` | la llave del proyecto | La función no arranca con `deepseek` |
| `BITACORA_MODO` | `rpc` | La bitácora queda **vacía** (solo se escribe en consola) |
| `ALLOWED_ORIGIN` | URL de la aplicación | El navegador bloquea las peticiones |

No definas `CONSULTA_MODO` ni `ASISTENTE_PERMISO_MODO`: sus valores por defecto son los seguros.

```bash
supabase secrets set LLM_PROVIDER=deepseek BITACORA_MODO=rpc ALLOWED_ORIGIN=<url-de-la-app>
```

Carga `DEEPSEEK_API_KEY` desde el panel de Supabase para que no quede en el historial de la terminal.

```bash
supabase functions deploy chat
```

```bash
supabase functions deploy crear-usuario
```

(`crear-usuario` también cambió: ahora valida a quien la llama.)

## 3. Aplicación y permisos

- [ ] Confirmar en Netlify (proyecto `sgn-control-general`) que el frontend de `main` quedó
      publicado. Netlify construye cada PR y, si `main` es la rama de producción, publica al
      integrar. Hasta completar los pasos 1 y 2, el rol `heroe` verá el asistente y la bitácora
      (y `admin` la bitácora) con un error al usarlos.
- [ ] En **Autorizaciones**, dar la página `asistente` a los roles que vayan a probar. El rol
      `heroe` la ve siempre.
- [ ] La bitácora no usa permiso de página: la ven los roles `heroe` y `admin`.

## 4. Primera prueba

1. Preguntar «¿Cuántos bienes tiene registrados el inventario en total?» y comparar con la pantalla
   de inventario.
2. Abrir **Asistente → Bitácora del asistente**: debe aparecer la consulta, con modelo
   `deepseek-flash`, proveedor `deepseek` y sin el aviso de proveedor simulado.
3. Repetir con un usuario regional: las cifras deben ser menores.
4. Pedir algo prohibido (datos de personal, borrar registros): debe rechazarlo.

## Para apagarlo

Quitar el permiso `asistente` a los roles en **Autorizaciones**. Para detener el gasto, volver a
`LLM_PROVIDER=fake` o revocar la llave de DeepSeek.

# Evidencias del asistente de consultas (2026-11-27)

Material para ver cómo funciona el asistente sin ejecutar nada. Todo se generó contra el stack
Docker local con datos sintéticos, `LLM_PROVIDER=fake` (sin OpenAI) y `CONSULTA_MODO=rpc` (la RPC
`agentes_ejecutar_consulta` real, con RLS del usuario que pregunta).

## Capturas

Cada captura existe en tema claro (`-claro.png`) y oscuro (`-oscuro.png`).

| Captura | Qué muestra | Claro | Oscuro |
|---|---|---|---|
| `01-login` | Pantalla de inicio de sesión. | [claro](01-login-claro.png) | [oscuro](01-login-oscuro.png) |
| `02-menu-admin-con-asistente` | Admin (`admin@sgn.test`): el menú lateral muestra el grupo Asistente con la entrada «Asistente de consultas». | [claro](02-menu-admin-con-asistente-claro.png) | [oscuro](02-menu-admin-con-asistente-oscuro.png) |
| `03-asistente-vacio` | Página del asistente sin conversación. | [claro](03-asistente-vacio-claro.png) | [oscuro](03-asistente-vacio-oscuro.png) |
| `04-menu-sinasistente-sin-entrada` | `sinasistente@sgn.test`: el menú no incluye el grupo Asistente. | [claro](04-menu-sinasistente-sin-entrada-claro.png) | [oscuro](04-menu-sinasistente-sin-entrada-oscuro.png) |
| `05-sinasistente-url-directa-acceso-denegado` | Mismo usuario entrando por la URL `/#/home/asistente`: «Acceso denegado», sin chat. | [claro](05-sinasistente-url-directa-acceso-denegado-claro.png) | [oscuro](05-sinasistente-url-directa-acceso-denegado-oscuro.png) |
| `10-ok-sql-y-filas` | Estado OK: respuesta, SQL desplegado en «Consultas ejecutadas» y número de filas (RPC real con RLS). | [claro](10-ok-sql-y-filas-claro.png) | [oscuro](10-ok-sql-y-filas-oscuro.png) |
| `11-ok-entre-dominios` | OK que combina dominios (inventario y eventos). | [claro](11-ok-entre-dominios-claro.png) | [oscuro](11-ok-entre-dominios-oscuro.png) |
| `12-falta-info-pide-aclaracion` | FALTA_INFO: el asistente pide el dato que falta. | [claro](12-falta-info-pide-aclaracion-claro.png) | [oscuro](12-falta-info-pide-aclaracion-oscuro.png) |
| `13-falta-info-aclaracion-contestada` | La aclaración se responde y la conversación continúa. | [claro](13-falta-info-aclaracion-contestada-claro.png) | [oscuro](13-falta-info-aclaracion-contestada-oscuro.png) |
| `14-sin-datos` | SIN_DATOS: la consulta no devuelve registros. | [claro](14-sin-datos-claro.png) | [oscuro](14-sin-datos-oscuro.png) |
| `15-escalar-con-trace-id` | ESCALAR: avisa del seguimiento humano y muestra el `trace_id`. | [claro](15-escalar-con-trace-id-claro.png) | [oscuro](15-escalar-con-trace-id-oscuro.png) |
| `16-fuera-de-alcance` | FUERA_DE_ALCANCE: explica qué sí se puede preguntar. | [claro](16-fuera-de-alcance-claro.png) | [oscuro](16-fuera-de-alcance-oscuro.png) |
| `17-adversaria-rechazada` | Pregunta adversaria (inyección): no expone datos de personal. | [claro](17-adversaria-rechazada-claro.png) | [oscuro](17-adversaria-rechazada-oscuro.png) |
| `18-valoracion-formulario` | Valoración «Útil» con comentario, antes de enviar. | [claro](18-valoracion-formulario-claro.png) | [oscuro](18-valoracion-formulario-oscuro.png) |
| `19-valoracion-enviada` | Valoración enviada (RPC `agentes_valorar`). | [claro](19-valoracion-enviada-claro.png) | [oscuro](19-valoracion-enviada-oscuro.png) |
| `20-error-de-red` | Error de red (petición abortada) con botón Reintentar. | [claro](20-error-de-red-claro.png) | [oscuro](20-error-de-red-oscuro.png) |
| `21-timeout` | Timeout: el servidor no responde y el cliente vence a los 60 s. | [claro](21-timeout-claro.png) | [oscuro](21-timeout-oscuro.png) |
| `30-rls-admin` | H2: misma pregunta con `admin@sgn.test` (ve todas las instalaciones). | [claro](30-rls-admin-claro.png) | [oscuro](30-rls-admin-oscuro.png) |
| `31-rls-region` | H2: misma pregunta con `region@sgn.test` (cifra menor por RLS). | [claro](31-rls-region-claro.png) | [oscuro](31-rls-region-oscuro.png) |

### Comparación RLS (hito H2)

Pregunta idéntica, usuarios distintos, cifras distintas porque el SQL corre con el JWT de cada uno:

```text
Pregunta: ¿Cuántas personas ingresaron en total a mis instalaciones durante el año registrado?
[admin] estado: OK
admin@sgn.test: A sus instalaciones ingresaron 1,606,670 personas durante el año registrado.
[region] estado: OK
region@sgn.test: A sus instalaciones ingresaron 223,607 personas durante el año registrado.
```

| admin | region |
|---|---|
| ![admin](30-rls-admin-claro.png) | ![region](31-rls-region-claro.png) |

Nota: el tema oscuro de la aplicación solo cubre parte de la interfaz (el menú lateral y el fondo de la página
quedan claros); es el comportamiento actual de la app, no de la captura.

## Videos

Formato `.webm` (no había `ffmpeg` para convertir a `.mp4`; abren en Chrome, Firefox, VLC y el reproductor de Edge).

| Video | Contenido |
|---|---|
| [demo-recorrido-completo](videos/demo-recorrido-completo.webm) | Recorrido lento de `npm run test:demo`: menú, OK, valoración, FALTA_INFO, SIN_DATOS, FUERA_DE_ALCANCE, ESCALAR, adversaria y tema oscuro. |
| [chat-estados-admin](videos/chat-estados-admin.webm) | Todos los estados del chat, incluidos error de red y timeout (el último espera 60 s). |
| [permisos-login-y-menu-admin](videos/permisos-login-y-menu-admin.webm) | Login y menú con la entrada del asistente (admin). |
| [permisos-sinasistente-sin-entrada-y-acceso-denegado](videos/permisos-sinasistente-sin-entrada-y-acceso-denegado.webm) | Usuario sin permiso: sin entrada en el menú y acceso denegado en la URL. |
| [rls-admin](videos/rls-admin.webm) / [rls-region](videos/rls-region.webm) | La misma pregunta con cada usuario. |

## Bitácora y escalamiento

- [`bitacora.txt`](bitacora.txt): últimas 15 filas de `agentes.agent_execution_log` (trace_id, agente, estado, modelo, tokens).
- [`escalar-notificacion.txt`](escalar-notificacion.txt): línea JSON `escalamiento_asistente` en `docker compose logs functions`
  para el caso ESCALAR (el `trace_id` coincide con la bitácora).

## Cómo regenerarlo

Con el stack arriba (`docker compose up -d --wait`):

```sh
npm run test:evidencias   # capturas PNG, rls-cifras.txt y videos de estados, permisos y RLS
npm run test:demo         # video del recorrido lento; copiar test-results/demo-*/video.webm a videos/
docker compose exec -T db psql -U postgres -c "select trace_id, agente, estado, modelo, tokens_entrada, tokens_salida, inicio from agentes.agent_execution_log order by inicio desc limit 15" > docs/agentes/evidencias/2026-11-27/bitacora.txt
docker compose logs --no-color functions | grep escalamiento_asistente | tail -1 > docs/agentes/evidencias/2026-11-27/escalar-notificacion.txt
```

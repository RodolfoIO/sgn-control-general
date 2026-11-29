# 2. Arquitectura

Cómo se despliega el sistema sobre la infraestructura actual de SGN Control, cómo fluye una consulta y por qué se tomó cada decisión. Opción seleccionada: **A, OpenAI (Responses API) + orquestación propia** (comparativa en [07-alternativas.md](07-alternativas.md)).

## Punto de partida

SGN Control es una SPA React 19 + Vite desplegada en Netlify, con Supabase (Postgres 17, Auth, PostgREST, RLS, RPC y Edge Functions en Deno). **No existe un backend propio.** Por eso el orquestador vive en una **Edge Function de Supabase** (`chat`) y las consultas se ejecutan **con el JWT del usuario**: las políticas RLS existentes se aplican al SQL generado por el modelo.

El flujo entre agentes lo controla el código; los modelos solo deciden dentro del rol de cada agente.

## Vista lógica

```mermaid
flowchart TD
  U[Usuario en el chat de SGN Control] --> COM[Agente de comunicación]
  COM --> ORQ[Agente orquestador]
  ORQ <--> ANA[Agente analista]
  ORQ --> D1[Agente dominio Inventario]
  ORQ --> D2[Agente dominio Ingresos]
  ORQ --> D3[Agente dominio Eventos]
  D1 --> VAL[Validador de SQL]
  D2 --> VAL
  D3 --> VAL
  VAL --> DB[(Postgres: vistas agentes.*, solo lectura, RLS)]
```

## Vista de despliegue

```mermaid
flowchart TD
  subgraph FE[Navegador: SGN Control, React en Netlify]
    CHAT[Componente Chat<br/>ruta /home/asistente<br/>PermissionRoute]
  end

  CHAT -- "POST /functions/v1/chat<br/>Authorization: JWT del usuario" --> EF

  subgraph SB[Supabase]
    subgraph EF[Edge Function chat - Deno / TypeScript]
      direction TB
      COM[Agente comunicación]
      ORQ[Agente orquestador<br/>plan validado por código]
      DOM[Agentes de dominio x3<br/>Inventario / Ingresos / Eventos]
      ANA[Agente analista]
      VER[Verificador de cifras]
      VAL[Validador SQL<br/>solo SELECT + vistas permitidas]
      LLM[LLMProvider<br/>adaptador OpenAI / falso]
      COM --> ORQ --> DOM --> VAL
      DOM --> ANA --> VER --> COM
      COM -.-> LLM
      ORQ -.-> LLM
      DOM -.-> LLM
      ANA -.-> LLM
    end

    subgraph PG[Postgres]
      RPC["public.agentes_ejecutar_consulta()<br/>SECURITY INVOKER, READ ONLY,<br/>statement_timeout, límite de filas"]
      VIEWS["Vistas agentes.* por dominio<br/>security_invoker = true"]
      BASE[("Tablas base con RLS<br/>inventario, ingresos, eventos...")]
      LOG[("agentes.agent_execution_log<br/>solo administración")]
      RRHH[("rrhh.* y datos personales<br/>FUERA del alcance del agente")]
      RPC --> VIEWS --> BASE
    end

    VAL -- "SQL validado + JWT del usuario" --> RPC
    EF -- "bitácora vía función SECURITY DEFINER" --> LOG
    SEC[("Supabase secrets<br/>OPENAI_API_KEY")] -.-> EF
  end

  LLM -- "Responses API<br/>(SDK openai, store: false)" --> OA[API de OpenAI<br/>gpt-6-luna / gpt-6.1-sol]
  EF -- "estado ESCALAR" --> NOT[Notificación a una persona<br/>correo o ticket]
  LIM[Presupuesto y alertas<br/>del proyecto en OpenAI] -.-> OA
```

## Flujo de una consulta

1. El usuario escribe en el chat. El frontend envía la pregunta, el historial corto y un `trace_id` a `chat` con su JWT.
2. `chat` valida el JWT y el permiso de página `asistente` dentro de la función (en local `VERIFY_JWT=false`, así que la validación propia es obligatoria).
3. Comunicación interpreta la pregunta: ambigüedad → `FALTA_INFO`; tema ajeno → rechazo con motivo.
4. El orquestador propone dominio(s) y si hace falta análisis; el código valida el plan contra el catálogo cerrado.
5. Los agentes de dominio del plan se ejecutan en paralelo. Cada uno genera SQL contra las vistas `agentes.*` de su dominio. El validador lo revisa y la RPC lo ejecuta con el JWT del usuario: Postgres aplica RLS y el alcance por instalación sin código adicional.
6. Con cero filas se responde `SIN_DATOS`. Con filas, el analista redacta y el verificador comprueba cada cifra contra los datos.
7. Comunicación da formato; el chat muestra respuesta, SQL ejecutado y estado. Cada paso queda en `agentes.agent_execution_log`.

Cada paso es un nodo puro, y las transiciones entre pasos están en una tabla que recorre un ejecutor genérico (D-010; tipos y tabla en [03-agentes-y-contrato.md](03-agentes-y-contrato.md#forma-de-los-nodos-y-del-flujo)).

## Interfaz

Chat embebido en SGN Control:

- La autenticación y la autorización ya están resueltas.
- Las consultas son auditables por usuario y los datos solo los ve quien tiene permiso.
- Facilita la adopción, que es la métrica de éxito.
- WhatsApp o Telegram requieren vincular números con cuentas, aprobar plantillas y asumir costos adicionales, sin aportar al objetivo.

La interfaz muestra la consulta ejecutada (para que el usuario confíe en el dato) y distingue visualmente cuatro estados: respuesta, falta información, sin datos y escalado a una persona. Incluye una valoración útil / no útil por respuesta.

El esquema de las vistas y los resultados de las consultas sí se envían a OpenAI para que los agentes trabajen; por eso aplica la [política de datos](04-gobernanza-y-seguridad.md#política-de-datos-y-proveedores-externos).

## Lo construido (estado al 27 nov 2026)

Implementado y verificado con `LLM_PROVIDER=fake` en el compose local. El adaptador de OpenAI existe pero no se ha ejecutado contra la API real (pendiente de `F1-T2` y `F8-T1`). Las rutas son relativas a la raíz del repositorio.

### Base de datos (carril A)

| Pieza | Archivo |
|---|---|
| Esquema `agentes`, bitácora `agentes.agent_execution_log`, valoraciones `agentes.agent_feedback`, `public.agentes_registrar_ejecucion()` y `public.agentes_valorar()` | `supabase/migrations/20261115100000_add_agent_execution_log.sql` |
| Permiso de página `asistente` (administración, región e inventario; no `sinasistente`) | `supabase/migrations/20261115101000_add_assistant_page_permission.sql` |
| Vistas `agentes.instalaciones`, `inventario_bienes`, `inventario_vales`, `inventario_mantenimientos`, `ingresos_diarios`, `ingresos_mensuales`, `eventos_registros` y `eventos_solicitudes_dafa`, todas con `security_invoker = true` | `supabase/migrations/20261127120000_agentes_vistas_dominios.sql` |
| RPC `public.agentes_ejecutar_consulta(dominio, sql)`: `SECURITY INVOKER`, `search_path = pg_catalog`, revalidación textual, transacción de solo lectura, límite de 500 filas, falla cerrada si `statement_timeout` es 0 o mayor de 30 s (D-014 a D-017, propuestas) | `supabase/migrations/20261127121000_agentes_ejecutar_consulta.sql` |
| Vista de costo por ejecución `agentes.costo_ejecucion` | `supabase/migrations/20261127122000_agentes_costo_ejecucion.sql` |
| Pruebas pgTAP (92 en total, 67 de ellas de la RPC y las vistas) | `supabase/tests/agent_security.test.sql`, `agent_rpc_seguridad.test.sql`, `seed_governance.test.sql` |
| Columnas aprobadas por dominio (borrador pendiente de D-008) | [dominios.md](../dominios.md) |

### Edge Function `chat` (carril B)

Todo bajo `supabase/functions/chat/`; 601 pruebas Deno en verde (`npm run test:functions`).

| Pieza | Archivo |
|---|---|
| Punto de entrada, grafo y modos (`LLM_PROVIDER`, `CONSULTA_MODO`, `ASISTENTE_PERMISO_MODO`) | `index.ts`, `modos.ts`, `config.ts` |
| Contrato congelado de petición, respuesta, bitácora y escenarios | `contract.ts` |
| Validación de JWT y permiso `asistente`, CORS y manejador HTTP | `auth/`, `http/` |
| Nodos del grafo: `comunicacion_entrada`, `orquestador`, `dominios`, `analista`, `verificador`, `comunicacion_salida` (y `eco`, de la Fase 2) | `agents/comunicacion/`, `agents/orquestador/`, `nodos/dominios.ts`, `agents/analista/`, `nodos/verificador.ts`, `agents/comunicacion-salida/`, `agents/eco/` |
| Agentes de dominio con la misma plantilla | `agents/comun/agente-dominio.ts`, `agents/dominio-inventario/`, `agents/dominio-ingresos/`, `agents/dominio-eventos/` |
| Tabla de transiciones, ejecutor genérico y regla de combinación de dominios (D-010) | `flujo/transiciones.ts`, `flujo/ejecutor.ts`, `flujo/combinar.ts`, `flujo/grafo-asistente.ts` |
| Guardas: validador de SQL (`libpg-query`, D-011), temas denegados, verificador de cifras | `guards/validador-sql.ts`, `guards/temas-denegados.ts`, `guards/verificador-cifras.ts` |
| Cliente de la RPC con el JWT del usuario y errores `P0001` clasificados | `datos/cliente.rpc.ts`, `datos/errores.ts` |
| Bitácora con enmascarado | `bitacora/rpc.ts`, `bitacora/enmascarar.ts` |
| `LLMProvider`: adaptador OpenAI (con reintentos y timeouts) y proveedor falso con 83 escenarios con SQL real | `providers/openai.ts`, `providers/fake.ts`, `providers/fake/escenarios.json` |
| Notificador de `ESCALAR` (`ninguno`, `consola` o `correo` por Google Apps Script) | `notificaciones/` |

### Interfaz (carril C)

| Pieza | Archivo |
|---|---|
| Página del chat, mensajes por estado y valoración | `src/portal/pages/assistant/` |
| Contrato, cliente de `/chat`, errores y modo simulado (`VITE_ASISTENTE_SIMULADO`) | `src/features/agents/` |
| Hooks de TanStack Query | `src/queries/agents/` |
| Valoración (`agentes_valorar`) | `src/api/agents/feedback.api.ts` |
| Pruebas: Vitest (63) y Playwright | `src/**/*.test.ts(x)`, `e2e/` |

### Evaluación y CI

| Pieza | Archivo |
|---|---|
| 49 preguntas con cifras esperadas, verificador sobre Postgres real y script de corrida | `evaluacion/preguntas.json`, `evaluacion/verificar-esperadas.ts`, `evaluacion/run.ts` |
| Corrida `fake-rpc`: 49 de 49 (mide la tubería, no el modelo; ver [evaluacion.md](../evaluacion.md)) | `evaluacion/resultados/2026-11-28-fake-rpc.json` |
| CI de las capas de prueba | `.github/workflows/agentes.yml` |
| Capturas, videos y reporte de E2E | [`docs/agentes/evidencias/2026-11-27/README.md`](../evidencias/2026-11-27/README.md) |

### Diferencias con el diseño original

- **`search_path`:** la RPC usa `pg_catalog`, no `agentes` (D-014, propuesta; diverge de D-007).
- **Revalidación:** la RPC repite una comprobación textual del SQL además del validador de `chat` (D-015, propuesta).
- **Solo lectura:** se hace con `set_config('transaction_read_only', ...)` dentro de la RPC (D-016, propuesta), sin rol nuevo.
- **Timeout:** el límite real es el del rol `authenticated` (8 s en el compose); en producción debe comprobarse (D-017 y «Límites conocidos» en [10-riesgos-y-adopcion.md](10-riesgos-y-adopcion.md#límites-conocidos)).
- **Texto libre:** `descripcion` en inventario se mantiene acotada a 200 caracteres (D-018, pregunta abierta al dueño del producto).
- **Sin permiso:** quien no tiene permiso sobre un dominio recibe cero filas y `SIN_DATOS` (D-019, propuesta).
- **Contrato:** `proveedor: "ninguno"` en la bitácora y otras extensiones aditivas (D-013, propuesta).
- **Moderación de OpenAI:** no incluida en el MVP (D-012, propuesta).
- Lo que sigue **sin verificarse** con el modelo real: latencia por nodo, límite de tiempo de la Edge Function con 5 o 6 llamadas, y el SDK `openai` con `zodTextFormat` contra la API (punto del spike `F2-B1`).

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| Edge Function en lugar de un servidor nuevo | El proyecto ya usa Edge Functions (`enviar-vale-inventario`). Sin infraestructura ni costo de cómputo adicional |
| OpenAI Responses API (D-001) | Decisión del dueño del producto. SDK oficial en TypeScript, salidas estructuradas con Zod y precios equivalentes a la opción anterior. La API de Claude queda como adaptador alternativo |
| Orquestador con modelo y validación por código | Cuenta como agente de IA con rol propio, pero el flujo sigue siendo determinista: el modelo solo elige dentro de una lista cerrada |
| Flujo propio con forma de grafo: nodos puros, tabla de transiciones y dominios en paralelo (D-010) | Cada nodo se prueba aislado. Las transiciones se leen en una tabla. El paralelismo reduce la latencia de las preguntas entre dominios. Pasar a LangGraph sería mecánico si se cumplen sus criterios de adopción |
| SQL ejecutado con el JWT del usuario | Reutiliza autorización y RLS existentes (alcance territorial, permisos por página). El agente nunca tiene más acceso que quien pregunta |
| Vistas `agentes.*` en lugar de tablas | Solo columnas útiles y no sensibles; el esquema que ve el modelo es pequeño y estable, y se beneficia del *prompt caching* automático |
| RRHH fuera de la primera versión | Contiene datos personales (hijos, contactos de emergencia, incidencias). Se evaluará con vistas enmascaradas |
| RPC con `READ ONLY`, `statement_timeout` y `LIMIT` | Defensa en profundidad: aunque el validador falle, la base impide escribir |
| Bitácora escrita por función `SECURITY DEFINER` | El cliente no puede leer ni alterar la bitácora; solo administración la consulta |
| Esquema `agentes` no expuesto en la API REST | Solo se accede mediante la RPC `public.agentes_*`, igual que el patrón `public.inventario_*` actual |
| `store: false` en cada llamada a OpenAI | La aplicación no necesita estado guardado en OpenAI; reduce datos retenidos por el proveedor |
| Fuentes de Google Sheets fuera del alcance | Los agentes solo ven lo que está en Postgres |
| Desarrollo sobre entorno local con datos sintéticos | Cumple la regla de datos del curso y no toca el proyecto de Supabase en uso |

## Puntos a verificar antes de construir (spike de la Fase 2)

- Límites vigentes de tiempo y memoria de las Edge Functions. Una consulta encadena de 5 a 6 llamadas al modelo. Hay que medir la latencia secuencial y la de tres dominios en paralelo; si no alcanza, devolver progreso por *streaming* (SSE) o dividir en pasos.
- Solo como dato para D-010: si `npm:@langchain/langgraph` carga en el runtime y compila un grafo mínimo. No implica adoptarlo.
- Que el SDK `openai` funcione en el runtime Deno de Supabase con `npm:openai@<versión fija>`, incluido `openai/helpers/zod` con la versión de Zod del proyecto. Plan B: `fetch` directo a `/v1/responses` y validación con Zod propia.
- Que un parser de SQL para PostgreSQL funcione en Deno (ver [06-herramientas-y-componentes.md](06-herramientas-y-componentes.md)).

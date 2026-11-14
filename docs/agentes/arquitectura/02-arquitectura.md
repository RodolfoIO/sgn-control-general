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

# Registro de decisiones

Decisiones de arquitectura y de proyecto del asistente multiagente. Una entrada por decisión; no se borran, se marcan como reemplazadas. Las decisiones pendientes indican la fase que las resuelve.

| ID | Fecha | Estado | Decisión | Quién decide |
|---|---|---|---|---|
| D-001 | 2 nov 2026 | Vigente | Proveedor del modelo: OpenAI (Responses API) en lugar de la API de Claude | Dueño del producto |
| D-002 | 26 oct 2026 | Vigente | Orquestación propia en una Edge Function de Supabase (`chat`), sin servidor nuevo | Equipo |
| D-003 | 26 oct 2026 | Vigente | El SQL generado se ejecuta con el JWT del usuario sobre vistas `agentes.*` | Equipo |
| D-004 | 28 oct 2026 | Vigente | Desarrollo, CI, evaluación y demo solo con datos sintéticos en Docker local | Equipo |
| D-005 | 28 oct 2026 | Vigente | RRHH y datos personales fuera de la primera versión | Equipo |
| D-006 | 2 nov 2026 | Vigente | Pruebas en cuatro capas: Deno test, Vitest, pgTAP y Playwright; evaluación con el modelo real aparte | Equipo |
| D-007 | 15 nov 2026 | Vigente | Sin rol nuevo: RPC `SECURITY INVOKER` en transacción de solo lectura, con timeout, límite de filas y vistas `security_invoker` sujetas a RLS | Carril A (Rodolfo) |
| D-008 | — | Pendiente (Fase 1) | Vistas y columnas exactas por dominio | Dueño del producto con carril C |
| D-009 | — | Pendiente (Fase 8) | Configuración final de modelos por agente | Equipo, con la evaluación |
| D-010 | 13 nov 2026 | Vigente | El flujo propio se escribe con forma de grafo: nodos puros, tabla de transiciones y dominios en paralelo. LangGraph queda como alternativa con criterios de adopción; LangChain y OpenRouter, evaluados y no adoptados | Equipo |

## D-001: OpenAI como proveedor del modelo

- **Contexto:** la versión del 28 de octubre usaba la Messages API de Anthropic. El dueño del producto decidió usar OpenAI.
- **Decisión:** el adaptador de producción de `LLMProvider` usa el SDK oficial `openai` con la Responses API, salidas estructuradas con Zod (`zodTextFormat`) y `store: false`. Modelos iniciales: `gpt-6-luna` en comunicación y orquestador, `gpt-6.1-sol` en dominios y analista (ver [arquitectura/05-proveedor-openai.md](arquitectura/05-proveedor-openai.md)).
- **Consecuencias:**
  - Costo prácticamente igual: Luna y Sol 6.1 tienen los mismos precios por token que Haiku 5.5 y Sonnet 5.5 (verificado el 2 nov 2026).
  - Cambian variables (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`), el ejemplo de adaptador, los campos de uso en la bitácora (`cached_tokens`, `reasoning_tokens`) y la configuración de razonamiento (`reasoning.effort`).
  - Sin cambios en agentes, contrato JSON, validador, RPC, bitácora, frontend ni preguntas de prueba, gracias a `LLMProvider`.
  - La API de Claude queda como adaptador alternativo documentado en [arquitectura/07-alternativas.md](arquitectura/07-alternativas.md).
  - Antes del piloto con datos reales se anexan a la autorización los términos vigentes de uso de datos de la API de OpenAI.

## D-007: solo lectura del agente (vigente)

- **Contexto:** la versión anterior pedía a la vez un rol `agente_lectura` y una RPC `SECURITY INVOKER` que corre con el JWT del usuario. Dentro de esa RPC el rol activo es `authenticated`, no `agente_lectura`, y las políticas RLS están escritas para `authenticated`, así que las dos ideas no se combinaban sin trabajo adicional.
- **Decisión de Rodolfo (15 nov 2026):** no crear un rol nuevo. La defensa de solo lectura queda así:
  1. `public.agentes_ejecutar_consulta(dominio text, sql text)` es `SECURITY INVOKER`, vuelve a validar el dominio y ejecuta en una transacción con `SET LOCAL transaction_read_only = on`, `statement_timeout` y `search_path = agentes`.
  2. El SQL se envuelve en una subconsulta con `LIMIT`, además de la validación previa que hace el carril B.
  3. `authenticated` recibe únicamente `USAGE` sobre `agentes` y `SELECT` sobre las vistas aprobadas. No recibe acceso directo a las tablas base ni permiso de escritura.
  4. Las vistas `agentes.*` usan `security_invoker = true` para que la RLS de las tablas base siga aplicando con la identidad del usuario.
  5. El esquema `agentes` no se agrega a los esquemas expuestos por PostgREST.
- **Alternativa descartada:** rol `agente_lectura` miembro de `authenticated` y `SET LOCAL ROLE` dentro de la RPC. Añade una capa, pero complica los permisos, la resolución de RLS y las pruebas sin aportar una garantía imprescindible frente a la transacción de solo lectura.
- **Consecuencias:** `F4-A3` implementa exactamente este mecanismo. `F4-A4` debe demostrar con pgTAP que la RPC rechaza escrituras, respeta timeout y límite de filas, aplica RLS y no expone vistas fuera del dominio ni tablas de `rrhh.*`.

## D-010: flujo propio con forma de grafo; LangGraph como alternativa

- **Contexto:** en el curso se evaluaron OpenRouter, LangChain y LangGraph. Se compararon con la orquestación propia de D-002 (detalle en [arquitectura/07-alternativas.md](arquitectura/07-alternativas.md#frameworks-de-orquestación-y-acceso-a-modelos)).
- **Decisión:**
  1. Se mantiene la orquestación propia (D-002), escrita como un grafo explícito:
     - Cada agente es un **nodo puro** `(estado, contexto) => Promise<estado parcial>`. Solo produce efectos a través del contexto que recibe (`LLMProvider`, cliente de la RPC, registrador de bitácora).
     - El orquestador separa la **tabla de transiciones** (de qué nodo se pasa a cuál, según el estado) del **ejecutor genérico**, que recorre la tabla, aplica el reintento uniforme, limita el número de pasos y registra cada nodo en la bitácora.
     - El nodo `dominios` ejecuta los dominios del plan **en paralelo** (`Promise.all`) y combina sus estados con una regla fija.
     - Tipos y transiciones en [arquitectura/03-agentes-y-contrato.md](arquitectura/03-agentes-y-contrato.md#forma-de-los-nodos-y-del-flujo).
  2. **LangGraph no se adopta**, pero queda como alternativa. Con la forma anterior, migrar es mecánico: los nodos pasan a `addNode`, la tabla a `addConditionalEdges` y el paralelismo a `Send`. Se reconsidera si se cumple al menos un criterio:
     - La latencia medida obliga a emitir progreso por paso (SSE) y programarlo a mano resulta costoso.
     - Se agrega un ciclo de autocorrección de SQL (validador → dominio) o aclaraciones de varios turnos con estado en el servidor.
     - El orquestador (transiciones + ejecutor) supera ~250 líneas o acumula casos especiales fuera de la tabla.
  3. **LangChain y OpenRouter** quedan como alternativas evaluadas y no adoptadas.
- **Por qué no LangGraph ahora:** el flujo es corto (seis nodos y un solo ciclo, verificador → analista). Lo que mejor sabe hacer LangGraph (estado persistente, interrupciones, procesos largos) no se aprovecha en una Edge Function sin estado. Su *checkpointer* de Postgres saldría del modelo de JWT y RLS (D-003). Además añade dependencias con compatibilidad en Deno sin verificar, y el flujo del orquestador es una tarea [núcleo] que el equipo debe poder explicar línea por línea.
- **Consecuencias:**
  - `F2-T1` congela también los tipos del flujo y la regla de combinación de dominios.
  - El spike `F2-B1` mide la latencia secuencial frente a la paralela y registra si `@langchain/langgraph` carga en el runtime, solo como dato.
  - `F3-B4` se divide en tabla de transiciones y ejecutor. Las fases 4 y 5 escriben sus agentes como nodos.
  - `F8-B2` revisa los criterios de adopción con latencias reales y registra el resultado en esta entrada.
  - Sin cambios en contrato JSON, validador, RPC, bitácora, frontend ni preguntas de prueba.

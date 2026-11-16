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
| D-007 | — | Pendiente (Fase 4) | Cómo se garantiza la solo lectura del agente: transacción `READ ONLY` + vistas, o rol `agente_lectura` | Carril A |
| D-008 | — | Pendiente (Fase 1) | Vistas y columnas exactas por dominio | Dueño del producto con carril C |
| D-009 | — | Pendiente (Fase 8) | Configuración final de modelos por agente | Equipo, con la evaluación |
| D-010 | 13 nov 2026 | Vigente | El flujo propio se escribe con forma de grafo: nodos puros, tabla de transiciones y dominios en paralelo. LangGraph queda como alternativa con criterios de adopción; LangChain y OpenRouter, evaluados y no adoptados | Equipo |
| D-011 | 14 nov 2026 | Vigente | Parser del validador de SQL: `libpg-query` 18.1.5 (variante lowmem); el validador exige nombres `agentes.*` y solo ajusta el `LIMIT` | Carril B |
| D-012 | 14 nov 2026 | Propuesta | Sin capa de moderación de OpenAI en el MVP (F6-B3) | Carril B, a confirmar por el equipo |

## D-001: OpenAI como proveedor del modelo

- **Contexto:** la versión del 28 de octubre usaba la Messages API de Anthropic. El dueño del producto decidió usar OpenAI.
- **Decisión:** el adaptador de producción de `LLMProvider` usa el SDK oficial `openai` con la Responses API, salidas estructuradas con Zod (`zodTextFormat`) y `store: false`. Modelos iniciales: `gpt-6-luna` en comunicación y orquestador, `gpt-6.1-sol` en dominios y analista (ver [arquitectura/05-proveedor-openai.md](arquitectura/05-proveedor-openai.md)).
- **Consecuencias:**
  - Costo prácticamente igual: Luna y Sol 6.1 tienen los mismos precios por token que Haiku 5.5 y Sonnet 5.5 (verificado el 2 nov 2026).
  - Cambian variables (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`), el ejemplo de adaptador, los campos de uso en la bitácora (`cached_tokens`, `reasoning_tokens`) y la configuración de razonamiento (`reasoning.effort`).
  - Sin cambios en agentes, contrato JSON, validador, RPC, bitácora, frontend ni preguntas de prueba, gracias a `LLMProvider`.
  - La API de Claude queda como adaptador alternativo documentado en [arquitectura/07-alternativas.md](arquitectura/07-alternativas.md).
  - Antes del piloto con datos reales se anexan a la autorización los términos vigentes de uso de datos de la API de OpenAI.

## D-007: solo lectura del agente (pendiente)

Validación del 2 nov 2026: la versión anterior pedía a la vez un rol `agente_lectura` y una RPC `SECURITY INVOKER` que corre con el JWT del usuario. Dentro de esa RPC el rol activo es `authenticated`, no `agente_lectura`, y las políticas RLS están escritas para `authenticated`, así que las dos ideas no se combinan sin trabajo adicional. Opciones:

1. **Recomendada:** sin rol nuevo. La RPC fija `SET LOCAL transaction_read_only = on`, `statement_timeout` y `search_path = agentes`, envuelve el SQL en una subconsulta con `LIMIT`, y `authenticated` solo tiene `USAGE` sobre `agentes` (no expuesto en PostgREST) y `SELECT` sobre sus vistas.
2. Rol `agente_lectura` miembro de `authenticated` con `SET LOCAL ROLE` dentro de la RPC: añade defensa, pero complica permisos y pruebas.

Se decide en `F4-A1` con pruebas pgTAP que demuestren que ninguna escritura es posible.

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

## D-011: parser del validador de SQL

- **Contexto:** el spike `F2-B1` (ver [spike-deno.md](spike-deno.md)) comparó `pgsql-ast-parser`, `node-sql-parser` y `libpg-query` con 23 casos válidos y maliciosos dentro de `supabase/edge-runtime:v1.77.4` (Deno 2.1.4).
- **Decisión:** `npm:libpg-query@18.1.5-lowmem-32.0`, el parser real de PostgreSQL en WASM, para que el validador y la base interpreten lo mismo. La variante normal (~138 MB) sumada al SDK de OpenAI supera los 150 MB por worker (`WORKER_RESOURCE_LIMIT`); la lowmem ocupa ~36 MB.
- **Consecuencias:** el validador exige nombres calificados `agentes.<vista>`, recorre el AST con lista blanca de nodos y no regenera el SQL (no hay deparser): solo ajusta o añade el `LIMIT` y vuelve a validar el texto final. La RPC `agentes_ejecutar_consulta` (F4-A3) debe envolver el SQL como subconsulta (`from (<sql>) t`) en lugar de concatenar `limit N`.
- **Descartadas:** `pgsql-ast-parser` (falla con `$$`, `dblink`, `COPY`, `EXPLAIN` e ignora `FOR UPDATE`) y `node-sql-parser` (falla con CTE que borran, `FOR UPDATE` y unicode).
- **Plan B:** `libpg-query@17.7.4` subiendo `memoryLimitMb` a 256 en el router.
- **Dato para D-010:** `@langchain/langgraph` 1.5.3 carga en el runtime y compila un grafo de dos nodos; no se adopta. El orquestador propio mide ~418 líneas (transiciones + ejecutor, incluida la medición de bitácora); el equipo debe decidir en F8-B2 si eso cuenta como criterio de adopción.

## D-012: moderación de OpenAI (propuesta, F6-B3)

- **Propuesta:** no añadir el endpoint de moderación en el MVP. Detecta violencia, odio, autolesión o contenido sexual, pero no los riesgos propios del asistente (fuera de alcance, RRHH, escritura, inyección de instrucciones), que ya cubren el prefiltro de temas denegados, el agente de comunicación, el validador de SQL y el verificador de cifras. Añadiría una llamada en serie antes del primer nodo.
- **Pendiente de verificar con red:** precio vigente (se cree gratuito) y latencia medida desde Edge Runtime.
- **Reconsiderar si:** la evaluación de la Fase 8 o el piloto muestran contenido abusivo real, o la organización lo exige. En ese caso, correrla en paralelo con `comunicacion_entrada` y registrarla en la bitácora como agente `moderacion`.

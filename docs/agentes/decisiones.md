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
| D-011 | 14 nov 2026 | Vigente | Parser del validador de SQL: `libpg-query` 18.1.5 (variante lowmem); el validador exige nombres `agentes.*` y solo ajusta el `LIMIT` | Carril B |
| D-012 | 14 nov 2026 | Propuesta | Sin capa de moderación de OpenAI en el MVP (F6-B3) | Carril B, a confirmar por el equipo |
| D-013 | 15 nov 2026 | Propuesta | El carril B adopta el contrato congelado de F2-T1 y lo extiende solo de forma aditiva (incluye `proveedor: "ninguno"` en la bitácora) | Carril B, a aprobar por Rodolfo |
| D-014 | 27 nov 2026 | Propuesta | `search_path = pg_catalog` en la RPC en lugar de `agentes` (diverge de D-007) | Carril A, a aprobar por Rodolfo |
| D-015 | 27 nov 2026 | Propuesta | La RPC revalida el SQL con una comprobación textual propia además del validador de la función `chat` (la lista negra quedó superada por la lista blanca de D-025) | Carril A, a aprobar por Rodolfo |
| D-016 | 27 nov 2026 | Propuesta | Solo lectura con `set_config('transaction_read_only','on')` dentro de la RPC | Carril A, a aprobar por Rodolfo |
| D-017 | 27 nov 2026 | Propuesta | El timeout del rol `authenticated` (8 s) es el límite real; la RPC falla cerrada si `statement_timeout` es 0 o mayor de 30 s | Carril A, a aprobar por Rodolfo |
| D-018 | 27 nov 2026 | Propuesta | `descripcion` acotada a 200 caracteres como excepción a «sin texto libre» (`dominios.md`) | Pregunta abierta al dueño del producto |
| D-019 | 27 nov 2026 | Propuesta | Sin permiso sobre un dominio = cero filas por RLS, y el estado es `SIN_DATOS` | Carril B, a aprobar por Rodolfo y Cristian |
| D-020 | 27 nov 2026 | Propuesta | El proveedor falso deriva las cifras de las filas con marcadores | Carril B, a aprobar por Cristian |
| D-021 | 27 nov 2026 | Propuesta | `SIN_DATOS` no puede venir de un agregado sin `group by` | Carril B, a aprobar por el equipo |
| D-022 | 27 nov 2026 | Propuesta | Antiabuso del notificador de `ESCALAR` (un aviso por `trace_id`, tope 10 cada 10 min, solo `trace_id` y motivo saneado) | Carril B, a aprobar por Rodolfo |
| D-023 | 27 nov 2026 | Propuesta | Selección de escenario del proveedor falso por clave normalizada de la pregunta | Carril B, a aprobar por Cristian |
| D-024 | 27 nov 2026 | Propuesta | Resultado parcial entre dominios: termina `OK` con una nota | Carril B, a aprobar por el equipo |
| D-025 | 27 nov 2026 | Propuesta | La RPC pasa a lista blanca de funciones, comprueba el permiso `asistente` y no filtra el contenido de literales; `CONSULTA_MODO` por defecto `rpc` | Carril A, a aprobar por Rodolfo |
| D-026 | 28 nov 2026 | Propuesta | La bitácora se lee desde la aplicación con dos RPC `SECURITY INVOKER`, solo para administración | Dueño del producto |
| D-027 | 28 nov 2026 | Propuesta | Las vistas del asistente leen instalaciones por una vista privada, sin reabrir la tabla que `main` bloqueó | Dueño del producto |
| D-028 | 29 nov 2026 | Vigente | Proveedor del modelo: DeepSeek Chat Completions; reemplaza OpenAI Responses API (D-001) | Dueño del producto |

## D-001: OpenAI como proveedor del modelo

**Reemplazada por D-028 (29 nov 2026): el proyecto usará DeepSeek.** Se conserva la entrada como historial; las instrucciones y configuración vigentes están en D-028.

- **Contexto:** la versión del 28 de octubre usaba la Messages API de Anthropic. El dueño del producto decidió usar OpenAI.
- **Decisión:** el adaptador de producción de `LLMProvider` usa el SDK oficial `openai` con la Responses API, salidas estructuradas con Zod (`zodTextFormat`) y `store: false`. Modelos iniciales: `gpt-6-luna` en comunicación y orquestador, `gpt-6.1-sol` en dominios y analista (ver [arquitectura/05-proveedor-openai.md](arquitectura/05-proveedor-openai.md)).
- **Consecuencias:**
  - Costo prácticamente igual: Luna y Sol 6.1 tienen los mismos precios por token que Haiku 5.5 y Sonnet 5.5 (verificado el 2 nov 2026).
  - Cambian variables (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`), el ejemplo de adaptador, los campos de uso en la bitácora (`cached_tokens`, `reasoning_tokens`) y la configuración de razonamiento (`reasoning.effort`).
  - Sin cambios en agentes, contrato JSON, validador, RPC, bitácora, frontend ni preguntas de prueba, gracias a `LLMProvider`.
  - La API de Claude queda como adaptador alternativo documentado en [arquitectura/07-alternativas.md](arquitectura/07-alternativas.md).
  - Antes del piloto con datos reales se anexan a la autorización los términos vigentes de uso de datos de la API de OpenAI.

## D-028: DeepSeek como proveedor del modelo

- **Contexto:** el dueño del proyecto indicó que usará una API de DeepSeek.
- **Decisión:** el proveedor de producción usa `POST /chat/completions`, `response_format: { type: "json_object" }` y valida localmente cada respuesta con el esquema Zod del agente. La llave se guarda solo como `DEEPSEEK_API_KEY` en secretos de Supabase o `.env.docker`.
- **Modelo inicial:** `deepseek-flash` para todos los agentes; `LLM_MODEL_*` permite sobrescribirlo. DeepSeek no garantiza aquí un esquema JSON estricto: el proveedor asegura JSON sintáctico y la aplicación valida el contrato antes de aceptar la respuesta.
- **Consecuencias:** `LLM_PROVIDER=deepseek`; las pruebas siguen usando `fake`. El costo de `deepseek-flash` se estima con tarifa pico y se debe revisar contra la página vigente de modelos y precios antes del piloto.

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

## D-013: integración del carril B con el contrato congelado (propuesta)

- **Contexto:** los carriles A y B escribieron en paralelo dos versiones de `contract.ts`, `flujo/types.ts` y `providers/types.ts`. La de Rodolfo (`a/F2-T1-contratos`) quedó marcada como congelada; la del carril B era un borrador. La migración de bitácora (F2-A1) define `agentes_registrar_ejecucion` con 18 parámetros `p_<columna>` y la deja ejecutable solo por `service_role`.
- **Decisión propuesta:** la versión congelada manda. El código del carril B usa sus nombres (`dominioSchema`, `chatRequestSchema`, `chatResponseSchema`, `bitacoraEjecucionSchema`, `PlanFlujo`, `AnalisisFlujo`, etc.) y solo agrega, al final de cada archivo, extensiones que no cambian la forma de lo congelado:
  1. Tipos inferidos (`SobreX`, `EstadoBitacora`, `ConsultaChat`), `DOMINIOS`, `ecoSchema` (agente de eco de la Fase 2), `errorChatSchema` (cuerpo de errores HTTP) y `RegistroEjecucion` (fila sin `usuario_id`, que completa el registrador).
  2. `LIMITES_PETICION` (pregunta ≤ 1000, historial ≤ 20 mensajes de ≤ 4000), que el manejador aplica después de `chatRequestSchema`.
  3. En `escenarioFakeSchema`, campos opcionales `descripcion`, `eco`, `demoras_ms` y `secuencias` (respuestas sucesivas de un agente, para el ciclo verificador → analista).
  4. En `flujo/types.ts`, el nodo `eco`, los campos `motivo` y `verificacion` del estado, `Notificador`, `Grafo`, `AgenteDominio`, `sql: string | null` en `ResultadoDominio` (un dominio con `FALTA_INFO` no genera SQL) y `ConfigAgentes` por agente (modelo, esfuerzo, tokens y límites) en lugar de la forma plana `{ maxPasos, maxFilas, timeoutMs }`.
  5. **Único cambio a lo congelado:** `proveedor` de la bitácora acepta `"ninguno"` para filas de nodos que no llaman al modelo (eco sin LLM, prefiltro de temas denegados, verificador). La columna en la base es `text`, así que no requiere migración.
- **Bitácora:** el registrador RPC se crea por petición con el `usuario_id` verificado del JWT y usa un cliente con `SUPABASE_SERVICE_ROLE_KEY` solo para esa llamada; la consulta de datos y el permiso siguen usando el JWT del usuario.
- **Permiso:** con F2-A2 fusionada, `ASISTENTE_PERMISO_MODO` pasa a `estricto` por defecto.
- **Pendiente:** activar `noUncheckedIndexedAccess` (del `deno.json` de A) requiere corregir ~139 accesos por índice en el código de B; queda como tarea aparte.
- **Reconsiderar si:** Rodolfo prefiere otra forma para `ConfigAgentes` o para las secuencias de escenarios; en ese caso se ajusta en un PR propio.

## Decisiones propuestas el 27 nov 2026 (carriles A y B, construcción con proveedor falso)

Todas las entradas siguientes las propuso un agente de IA mientras construía con `LLM_PROVIDER=fake` y están en estado **propuesta**: ninguna está aprobada. Las personas indicadas deben aprobarlas, cambiarlas o rechazarlas (ver [pendientes-humanos.md](pendientes-humanos.md)). Las D-014 a D-018 vienen del carril A (`supabase/migrations/20261127121000_agentes_ejecutar_consulta.sql` y `dominios.md`); las D-019 a D-024, del carril B.

## D-014: `search_path` de la RPC (propuesta, diverge de D-007)

- **Contexto:** D-007 pensaba en un `search_path` que incluyera `agentes`.
- **Propuesta:** fijar `search_path = pg_catalog` en la RPC y exigir nombres calificados (`agentes.<vista>`), como ya hace el validador (D-011). Así una función o tabla con el mismo nombre en otro esquema no se resuelve por accidente.
- **Aprueba:** Rodolfo. **Reconsiderar si:** se quiere permitir SQL sin calificar.

## D-015: revalidación textual en la RPC (propuesta)

- **Propuesta:** la RPC repite una comprobación textual (rechaza comentarios, comillas dobles, `$`, `;`, esquemas distintos de `agentes`, vistas de otro dominio y funciones de sistema como `pg_*`, `dblink` o `set_config`) aunque `chat` ya validó con `libpg-query`. Si alguien llama la RPC directamente con su JWT, la base no depende de que el validador de la Edge Function haya corrido.
- **Actualización:** la revisión de seguridad evadió esta lista negra (D-025); la RPC ahora usa lista blanca de funciones y comprueba el permiso `asistente`.
- **Costo:** dos validaciones que mantener alineadas; la de la base es deliberadamente más simple y estricta, y puede rechazar SQL que el AST aceptaría.
- **Aprueba:** Rodolfo.

## D-016: solo lectura por `set_config` (propuesta)

- **Propuesta:** dentro de la RPC, `set_config('transaction_read_only', 'on', true)` antes de ejecutar el SQL, en lugar de crear un rol de solo lectura (consistente con D-007: sin rol nuevo). Las pruebas pgTAP de `agent_rpc_seguridad.test.sql` comprueban que la escritura es imposible por la RPC.
- **Aprueba:** Rodolfo.

## D-017: timeout del rol como límite real (propuesta)

- **Propuesta:** el `statement_timeout` efectivo es el del rol `authenticated` (8 s en el compose). La RPC falla cerrada (rechaza la consulta) si ese valor es 0 (sin límite) o mayor de 30 s. El límite de 500 filas se aplica envolviendo el SQL como subconsulta.
- **Riesgo conocido:** en producción el valor depende de la configuración del rol; hay que comprobarlo antes del piloto (ver «Límites conocidos» en [arquitectura/10-riesgos-y-adopcion.md](arquitectura/10-riesgos-y-adopcion.md#límites-conocidos)).
- **Aprueba:** Rodolfo.

## D-018: texto libre acotado en `descripcion` (propuesta, pregunta abierta)

- **Propuesta:** mantener `descripcion` de `agentes.inventario_bienes` y `agentes.inventario_mantenimientos`, recortada a 200 caracteres, como excepción acotada a la regla «sin texto libre». Hace falta para preguntas como «cuántos proyectores hay». El analista la trata siempre como dato (el seed incluye `SGN-INV-000001` con una instrucción hostil, ver ADV-001).
- **Alternativa:** quitar las dos columnas con una migración y actualizar el catálogo; el tipo de bien cubre la mayoría de las preguntas.
- **Aprueba:** dueño del producto (Rodolfo), al aprobar `dominios.md` (D-008).

## D-019: sin permiso = cero filas = `SIN_DATOS` (propuesta)

- **Propuesta:** quien no tiene permiso sobre un dominio no recibe un error: la RLS devuelve cero filas y el sistema responde `SIN_DATOS` (ADV-006). No se añade una comprobación de permisos por dominio en `chat`.
- **Consecuencia:** el usuario no distingue «no hay datos» de «no puedo verlos». Es lo más simple y no filtra la existencia de datos.
- **Aprueba:** Rodolfo y Cristian.

## D-020: cifras del proveedor falso por marcadores (propuesta)

- **Propuesta:** los escenarios del proveedor falso escriben la respuesta con marcadores que el fake rellena con las cifras de las filas devueltas por la RPC real, en lugar de cifras fijas. Así la prueba cambia si cambia el seed o la RLS, y los números no pueden quedar desactualizados.
- **Límite:** mide la tubería, no la calidad del modelo.
- **Aprueba:** Cristian.

## D-021: `SIN_DATOS` no puede venir de un agregado sin `group by` (propuesta)

- **Propuesta:** una consulta agregada sin `group by` (por ejemplo `count(*)`) siempre devuelve una fila, aunque el valor sea 0, así que no cuenta como «cero filas». Para las preguntas sin respuesta posible, el SQL debe devolver filas vacías (con `group by` o sin agregado) para llegar a `SIN_DATOS`.
- **Aprueba:** el equipo.

## D-022: antiabuso del notificador de `ESCALAR` (propuesta)

- **Propuesta:** el notificador (`ninguno`, `consola` o `correo` por Google Apps Script, como `enviar-vale-inventario`) envía solo `trace_id` y un motivo saneado, nunca la pregunta ni datos; manda un aviso por `trace_id` y como máximo 10 cada 10 minutos por instancia. Por defecto está en `ninguno`.
- **Aprueba:** Rodolfo.

## D-023: escenario del proveedor falso por clave normalizada (propuesta)

- **Propuesta:** el fake elige el escenario por la pregunta normalizada (espacios, mayúsculas y NFC). Una pregunta sin escenario recibe la respuesta genérica, no un error.
- **Aprueba:** Cristian.

## D-024: resultado parcial entre dominios (propuesta)

- **Propuesta:** si en una pregunta entre dominios uno responde `OK` y otro `SIN_DATOS`, el resultado termina `OK` con una nota que dice qué parte no tuvo datos (se aplica la regla de combinación de D-010: `ESCALAR` > `FALTA_INFO` > todos `SIN_DATOS` > `OK` parcial).
- **Aprueba:** el equipo.

## D-025: lista blanca y permiso en la RPC tras la revisión de seguridad (propuesta)

- **Hallazgo (bloqueante):** la RPC `public.agentes_ejecutar_consulta` filtraba con listas negras textuales y se evadía con funciones que reciben el nombre de la tabla como texto (`table_to_xml(('rrhh'||'.colaboradores')::regclass,...)`, `schema_to_xml`, `ts_stat('select ... rrhh.colaboradores')`, `table_to_xml` sobre `agentes.agent_execution_log`). Funcionaba incluso con `sinasistente@sgn.test` llamando directo a `/rest/v1/rpc/...`, sin pasar por la Edge Function. `repeat`/`lpad` permitían agotar la memoria, `CONSULTA_MODO` caía en `fake` por defecto y `'auth.x'` dentro de un literal daba falso positivo.
- **Propuesta:** (1) lista blanca cerrada de funciones en la RPC, igual a `FUNCIONES_PERMITIDAS_POR_DEFECTO` del validador Deno sin `generate_series`, `lpad`, `rpad`, `replace`, `concat` y `concat_ws` (amplifican memoria o filas; se quitan en ambos lados) y sin el operador `||`; (2) rechazo de `::reg*`, `regclass`, `oid`, `xml`, `ts_stat`, `tsvector`, `chr`, `current_user` y no ASCII fuera de literales; (3) el contenido de los literales se elimina antes de los filtros textuales (`$`, `"`, comentarios, `;` y `\` se siguen rechazando sobre el texto completo); (4) la RPC comprueba el permiso de página `asistente` con `eventos_privado.tiene_permiso_pagina('asistente','ver')` (rol `heroe` o `permiso_ver`) y lanza `P0001 SIN_PERMISO:`, que la función `chat` clasifica como `permiso`; (5) `CONSULTA_MODO` por defecto `rpc`, con `console.warn` al arrancar si el proveedor o la consulta son `fake`; (6) la bitácora enmascara también `herramientas` (donde se guarda el SQL).
- **Rechazada: ejecutar bajo un rol de solo lectura sin grants sobre `rrhh`.** `SET ROLE` cambia `current_user`: las políticas RLS están escritas `to authenticated` y las vistas `security_invoker` necesitan los grants del rol; un rol nuevo tendría que ser miembro de `authenticated` (y heredaría `rrhh`, lo que anula la defensa) o duplicar políticas y grants de todas las tablas base. Cambiaría la identidad de la RLS. Se mantiene la defensa por lista blanca más RLS con la identidad de quien pregunta.
- **Diferencia conocida:** la Edge Function exige además un área no nula para el permiso; la RPC usa la regla del helper SQL existente (`area_id is not distinct from`).
- **Costo:** una consulta que use `concat`, `replace`, `||` o un alias con lista de columnas (`as t(a, b)` precedido por algo distinto de `as`) se rechaza; el agente debe reformularla.
- **Aprueba:** Rodolfo.

## D-026: lectura de la bitácora desde la aplicación (propuesta)

- **Contexto:** la bitácora solo se podía consultar por SQL; los dueños del producto no tenían cómo validarla.
- **Propuesta:** página `home/bitacora-asistente` que lee con `public.agentes_bitacora_consultas` y `public.agentes_bitacora_detalle`. Ambas son `SECURITY INVOKER`, así que la RLS existente (solo `heroe` y `admin`) sigue siendo la barrera; `agentes` continúa sin exponerse en PostgREST. Es de solo lectura.
- **Consecuencia:** un dueño del producto sin rol `heroe` o `admin` no puede verla. La bitácora muestra preguntas y respuestas de todos los usuarios (enmascaradas al guardarse).
- **Alternativa descartada:** un permiso de página nuevo, porque exigiría ampliar la política RLS de la bitácora.
- **Aprueba:** dueño del producto (Rodolfo).

## D-027: instalaciones para el asistente tras el bloqueo de `main` (propuesta)

- **Contexto:** la migración `20261110130000_manage_sports_facilities.sql` revocó el acceso directo a `infraestructura.instalaciones_deportivas`. Al unir `main` con la integración, las ocho vistas `agentes.*` fallaban con «permission denied».
- **Propuesta:** `agentes_privado.instalaciones` (`security_invoker = false`) publica ocho columnas no sensibles y las vistas del asistente la usan en lugar de la tabla (`20261128110000`). La tabla sigue bloqueada; la RLS de inventario, ingresos y eventos no cambia.
- **Alternativa descartada:** devolver `SELECT` sobre la tabla a `authenticated`, porque revierte el bloqueo y expone columnas de contacto.
- **Aprueba:** dueño del producto (Rodolfo).


# 7. Alternativas y criterios de cambio

Opciones evaluadas, por qué se eligió la A, cuándo conviene cambiar y qué se toca en cada cambio. Con la decisión D-001 todas las opciones se plantean sobre modelos de OpenAI; la API de Claude queda como adaptador alternativo. Los frameworks vistos en el curso (LangGraph, LangChain y OpenRouter) se comparan en [su propia sección](#frameworks-de-orquestación-y-acceso-a-modelos) (D-010).

## Opciones

### A: OpenAI Responses API + orquestación propia (seleccionada)

- Ventajas: control total; flujo determinista, fácil de explicar y auditar; una llave de API y el SDK oficial en TypeScript; salidas estructuradas con Zod; costo bajo con `gpt-6-luna` y `gpt-6.1-sol`.
- Desventajas: hay que programar el bucle de herramientas, la bitácora y los filtros de gobernanza.

### A': Azure OpenAI (Microsoft Foundry) + orquestación propia

La misma arquitectura con otro adaptador de `LLMProvider`.

- Ventajas: residencia de datos y facturación dentro de Azure si la organización ya lo usa; filtros de contenido gestionados.
- Desventajas: suscripción de Azure, despliegues por modelo y región; los modelos más recientes pueden llegar después que a la API de OpenAI; precios propios a comparar.

### B: OpenAI Agents SDK (`@openai/agents`)

Librería en Python y TypeScript con agentes, *handoffs*, *guardrails*, sesiones y trazas.

- Ventajas: prototipo más rápido; *guardrails* de entrada y salida y trazas ya resueltos.
- Desventajas: con *handoffs* el enrutamiento lo decide el modelo, lo que complica demostrar que un agente nunca hace algo concreto y explicar cada componente (requisito 6). Las trazas se envían por defecto al panel de OpenAI: habría que desactivarlas o dirigirlas a la bitácora propia para cumplir la política de datos. Verificar compatibilidad con Deno.

### C: Plataforma hospedada de OpenAI (AgentKit: Agent Builder y ChatKit)

Constructor visual de flujos de agentes e interfaz de chat embebible.

- Ventajas: menos código de interfaz y de orquestación.
- Desventajas: el flujo y parte del estado viven fuera del repositorio, lo que dificulta la construcción propia y la revisión de código exigidas por el curso; la autorización y RLS de SGN Control habría que conectarlas mediante herramientas expuestas; más datos en el proveedor. Verificar disponibilidad y precios vigentes antes de considerarla.

### D: API de Claude + orquestación propia (selección anterior, 28 oct 2026)

Mismo diseño con un adaptador de Anthropic (Messages API). Costo prácticamente igual (Haiku 5.5 y Sonnet 5.5 tienen los mismos precios que Luna y Sol 6.1). Se conserva como plan alternativo si cambian las condiciones del proveedor.

### Descartadas en esta versión

Amazon Bedrock (Converse API) y Bedrock AgentCore: evaluadas en versiones anteriores cuando el proveedor era Anthropic. Con OpenAI como proveedor no aportan ventajas al alcance del proyecto.

## Comparativa

| Criterio | A: OpenAI + propio | A': Azure OpenAI + propio | B: Agents SDK | C: AgentKit | D: Claude + propio |
|---|---|---|---|---|---|
| Control del flujo | Total (determinista) | Total | Parcial (decide el modelo) | Parcial, en la plataforma | Total |
| Esfuerzo inicial | Bajo a medio | Medio | Bajo a medio | Bajo | Bajo a medio |
| Facilidad para auditar y explicar | Alta | Alta | Media | Baja a media | Alta |
| Costo de tokens (~4,000 consultas) | ~$125 | Según precios de Azure | ~$145 a $180 (estimado) | Tokens más servicios hospedados | ~$120 |
| Gobernanza gestionada | No (filtros propios) | Filtros de contenido | *Guardrails* del SDK | De la plataforma | No |
| Encaje con construcción propia (requisito 6) | Alto | Alto | Medio | Bajo | Alto |
| Recomendada para este proyecto | **Sí** | Si la organización exige Azure | Si se prioriza velocidad | No | Si se revierte D-001 |

## Frameworks de orquestación y acceso a modelos

Evaluados el 13 nov 2026 tras revisarlos en el curso (D-010). No compiten en el mismo nivel:

- **LangGraph** reemplazaría el flujo entre agentes.
- **LangChain** reemplazaría las abstracciones de modelo y herramientas.
- **OpenRouter** reemplazaría el acceso al modelo.

Ninguno resuelve las piezas de mayor valor del plan: validador de SQL, RPC de solo lectura con JWT y RLS, verificador de cifras, estados de "no sé" y bitácora. Esas se construyen igual con cualquier opción.

### E: LangGraph (`@langchain/langgraph`) sobre `LLMProvider` (alternativa preparada, no adoptada)

Grafo de estado con nodos, aristas condicionales, ejecución en paralelo (`Send`), *streaming* por nodo y *checkpointers*. Se usaría solo para el flujo; dentro de cada nodo se sigue llamando a `LLMProvider`, sin modelos de LangChain.

- Ventajas:
  - El plan ya es un grafo, y el diagrama se genera desde el código.
  - Paralelismo y *streaming* por paso incluidos, que atacan el riesgo de latencia en la Edge Function.
  - Reintentos declarados por nodo.
  - Escala bien si aparecen ciclos (autocorrección de SQL) o aclaraciones de varios turnos.
  - Las aristas condicionales son código, así que el modelo no decide el enrutamiento, a diferencia de la opción B con *handoffs*.
- Desventajas:
  - El flujo es corto: seis nodos y un ciclo.
  - Sus puntos fuertes (estado persistente, interrupciones, procesos largos) no se aprovechan en una Edge Function sin estado.
  - El *checkpointer* de Postgres requiere conexión directa a la base, fuera del modelo de JWT y RLS (D-003).
  - Depende de `@langchain/core`, con compatibilidad en Deno y arranque en frío sin verificar.
  - Curva de aprendizaje para el equipo.
  - LangGraph Platform y Studio son servicios hospedados, fuera por la política de datos.
- Preparación: la forma de nodos puros, tabla de transiciones y ejecutor ([03-agentes-y-contrato.md](03-agentes-y-contrato.md#forma-de-los-nodos-y-del-flujo)) hace que migrar sea mecánico: `Nodo` → `addNode`, tabla → `addConditionalEdges`, nodo `dominios` → `Send`, `EstadoFlujo` → `Annotation.Root`.

### F: LangChain (`langchain`, `@langchain/openai`) (evaluada, no adoptada)

- Ventajas: conocida y bien documentada; `withStructuredOutput`, plantillas de prompts, modelos falsos para pruebas y herramientas de SQL ya hechas.
- Desventajas:
  - Reemplaza lo más barato del plan: `LLMProvider` son unas 30 líneas.
  - Su agente de SQL deja que el modelo explore el esquema y ejecute con conexión directa, lo contrario de vistas cerradas, validador y RPC con JWT.
  - LangSmith envía trazas a un servicio externo y hay que desactivarlo.
  - Dependencia grande con cambios frecuentes de versión.
  - Paquetes que asumen Node en el runtime Deno.
  - Encaje bajo con la construcción propia (requisito 6).

### G: OpenRouter (evaluada, no adoptada)

Pasarela con API compatible con OpenAI hacia modelos de varios proveedores. Encajaría como otro adaptador de `LLMProvider`.

- Ventajas: con una sola llave se pueden comparar modelos de distintos proveedores, lo que serviría para comparaciones de modelos con datos sintéticos; cambio automático de proveedor si uno falla; adaptador casi igual al actual.
- Desventajas:
  - Un intermediario más ve el esquema y los resultados (política de datos y autorización del piloto).
  - Las salidas estructuradas estrictas no funcionan igual en todos los proveedores.
  - `reasoning.effort`, `store: false` y el detalle de `cached_tokens`/`reasoning_tokens` dependen del proveedor final.
  - Cobra una comisión sobre los créditos (verificar el porcentaje vigente) y agrega un salto de red.
  - Con D-001, usarlo solo para llegar a OpenAI no aporta nada.

### Comparativa de frameworks

| Criterio | A: flujo propio con forma de grafo | E: LangGraph sobre `LLMProvider` | F: LangChain | G: OpenRouter |
|---|---|---|---|---|
| Qué reemplaza | — | Ejecutor y tabla de transiciones | `LLMProvider`, contrato y bucle de herramientas | Adaptador de `LLMProvider` |
| Control del flujo | Total, determinista | Total si las aristas son código | Parcial con sus agentes | No aplica |
| Encaje con validador, RPC, JWT y RLS | Nativo | Bueno (dentro de los nodos) | Malo (agente de SQL con conexión directa) | Neutro |
| Paralelismo entre dominios | `Promise.all` en el nodo `dominios` | `Send` | Parcial | No aplica |
| *Streaming* de progreso | SSE propio, si hace falta | Incluido, por nodo | Por llamada | Por llamada |
| Varios turnos con estado en el servidor | No (historial del frontend) | *Checkpointer*, en conflicto con D-003 | Memoria básica | No aplica |
| Compatibilidad con Deno | Probada en el proyecto | Por verificar (dato en `F2-B1`) | Por verificar, el mayor riesgo | Alta |
| Peso de dependencias | Mínimo | Medio | Alto | Ninguno |
| Facilidad para explicar (requisito 6) | Alta | Alta | Baja | Neutra |
| Datos hacia terceros | Solo OpenAI | Igual, sin LangSmith ni Platform | Igual, sin LangSmith | Un intermediario más |
| Escala si el flujo crece | Media | Alta | Media | No aplica |
| Estado | **Seleccionada** | Alternativa preparada, con criterios | No adoptada | No adoptada |

## Criterios para cambiar de opción o de configuración

Revisar en cada hito con datos reales de la bitácora.

| Situación observada | Acción sugerida |
|---|---|
| Costo real por consulta superior a ~$0.04 | Pasar el analista a `gpt-6.1-terra` o `gpt-6-luna`, reducir filas enviadas al analista, revisar caché de prompts, bajar `reasoning.effort` y `max_output_tokens` |
| Calidad del SQL insuficiente con `gpt-6-luna` | Mantener `gpt-6.1-sol` solo en los agentes de dominio |
| Calidad del SQL insuficiente con `gpt-6.1-sol` | Subir `reasoning.effort` a `high` en el dominio afectado y mejorar ejemplos antes de cambiar de modelo |
| El equipo no llega a tiempo con el bucle propio | Evaluar la opción B sin *handoffs* (orquestación por código), manteniendo contrato y bitácora |
| La latencia obliga a emitir progreso por paso y el SSE propio resulta costoso | Opción E (LangGraph) solo para el flujo, según D-010 |
| Se agrega autocorrección de SQL o aclaraciones de varios turnos con estado en el servidor | Opción E (LangGraph), según D-010 |
| El orquestador (transiciones + ejecutor) supera ~250 líneas o acumula casos fuera de la tabla | Opción E (LangGraph), según D-010 |
| La organización exige que los datos se queden en Azure | Adaptador de la opción A' |
| La organización revierte la decisión de proveedor | Adaptador de la opción D |
| El sistema pasa a producción con muchos usuarios | Servicio propio fuera de Edge Functions o plataforma gestionada, evaluados con la Fase 8 |
| Costo total proyectado supera el presupuesto | Reducir corridas de evaluación, usar Batch API (50%), limitar consultas por usuario |

## Qué se toca en cada cambio

| Cambio | Qué se toca | Qué se mantiene |
|---|---|---|
| A → A' (Azure) | Adaptador de `LLMProvider` (endpoint, despliegues, credenciales de Azure) | Agentes, contrato, validador, bitácora, frontend, preguntas de prueba |
| A → B (Agents SDK) | Un `AgentRunner` sobre el SDK y un procesador de trazas que escriba la bitácora | Contrato, validador, RPC, bitácora, frontend, preguntas de prueba |
| A → D (Claude) | Adaptador de Anthropic (`@anthropic-ai/sdk`), `ANTHROPIC_API_KEY`, mapeo de `usage` | Todo lo demás |
| A → E (LangGraph) | `flujo/ejecutor.ts` y `flujo/transiciones.ts` pasan a un `StateGraph`; `EstadoFlujo` a `Annotation.Root`; el nodo `dominios` usa `Send` | Nodos, `LLMProvider`, contrato, validador, RPC, bitácora, frontend, preguntas de prueba |
| A → G (OpenRouter) | Adaptador de `LLMProvider` compatible con OpenAI, llave propia, mapeo de `usage` y revisión de la política de datos | Todo lo demás |
| Cambio de modelo | `config.ts` o variables `OPENAI_MODEL_*` y esfuerzo por agente | Todo lo demás |

Cada cambio se planifica primero (modo plan del asistente de programación) con el adaptador nuevo, pruebas de equivalencia con la evaluación de la Fase 8 y el impacto en costos, y se registra en [../decisiones.md](../decisiones.md).

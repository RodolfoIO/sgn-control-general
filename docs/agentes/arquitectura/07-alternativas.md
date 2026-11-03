# 7. Alternativas y criterios de cambio

Opciones evaluadas, por qué se eligió la A, cuándo conviene cambiar y qué se toca en cada cambio. Con la decisión D-001 todas las opciones se plantean sobre modelos de OpenAI; la API de Claude queda como adaptador alternativo.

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

## Criterios para cambiar de opción o de configuración

Revisar en cada hito con datos reales de la bitácora.

| Situación observada | Acción sugerida |
|---|---|
| Costo real por consulta superior a ~$0.04 | Pasar el analista a `gpt-6.1-terra` o `gpt-6-luna`, reducir filas enviadas al analista, revisar caché de prompts, bajar `reasoning.effort` y `max_output_tokens` |
| Calidad del SQL insuficiente con `gpt-6-luna` | Mantener `gpt-6.1-sol` solo en los agentes de dominio |
| Calidad del SQL insuficiente con `gpt-6.1-sol` | Subir `reasoning.effort` a `high` en el dominio afectado y mejorar ejemplos antes de cambiar de modelo |
| El equipo no llega a tiempo con el bucle propio | Evaluar la opción B sin *handoffs* (orquestación por código), manteniendo contrato y bitácora |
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
| Cambio de modelo | `config.ts` o variables `OPENAI_MODEL_*` y esfuerzo por agente | Todo lo demás |

Cada cambio se planifica primero (modo plan del asistente de programación) con el adaptador nuevo, pruebas de equivalencia con la evaluación de la Fase 8 y el impacto en costos, y se registra en [../decisiones.md](../decisiones.md).

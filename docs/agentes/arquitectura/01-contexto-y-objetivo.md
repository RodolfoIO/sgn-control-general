# 1. Contexto y objetivo

Qué problema resuelve el asistente, cómo se mide el éxito y cómo cubre los requisitos y entregables del curso Data Science at Work.

## Contexto

SGN Control es una aplicación interna con múltiples módulos, autenticación y autorización. Algunas consultas de datos requieren hoy acceso directo a la base de datos, lo que detiene reuniones y genera varias iteraciones.

**Tarea a automatizar:** consulta de información estructurada en SGN Control con lenguaje natural.

**Métrica de éxito:** que la organización adopte la herramienta y que cada consulta reduzca el tiempo y la cantidad de clicks necesarios para obtener el dato, frente a la línea base.

## Línea base (pendiente de medir, Fase 1)

| Consulta común | Método actual | Clicks | Tiempo | Pasos / personas involucradas |
|---|---|---|---|---|
| (por completar) | | | | |

Medir entre 5 y 8 consultas reales y frecuentes. La misma tabla se repite con el sistema terminado (Fase 8). Se añade una métrica de calidad: porcentaje de respuestas correctas sobre el conjunto de preguntas de prueba.

## Requisitos del curso y cómo se cubren

Estado al 27 nov 2026: construido y verificado con el proveedor falso en el compose local. Las evidencias de la columna «Evidencia» son enlaces a código y pruebas; las capturas y videos están en [`evidencias/2026-11-27/README.md`](../evidencias/2026-11-27/README.md). Lo que depende del modelo real de OpenAI queda marcado como pendiente.

| Requisito del programa | Cómo se cubre | Dónde | Evidencia (27 nov 2026) |
|---|---|---|---|
| 1. Multiagente: mínimo 3 agentes con roles diferenciados | Seis agentes de IA: comunicación, orquestador, analista y tres de dominio (Inventario, Ingresos, Eventos), sin solapamiento de funciones | [03-agentes-y-contrato.md](03-agentes-y-contrato.md) | Código: [`agents/`](../../../supabase/functions/chat/agents/) (`comunicacion`, `orquestador`, `dominio-inventario`, `dominio-ingresos`, `dominio-eventos`, `analista`, `comunicacion-salida`) y [`flujo/grafo-asistente.ts`](../../../supabase/functions/chat/flujo/grafo-asistente.ts). Pruebas: `nodo_test.ts` de cada agente. Con el modelo real: pendiente (`F8-T1`) |
| 2. Gobernanza mínima | Prompt de sistema con alcance explícito, lista cerrada de herramientas, salidas estructuradas validadas por código, filtro de temas fuera de alcance | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md) | Código: [`guards/temas-denegados.ts`](../../../supabase/functions/chat/guards/temas-denegados.ts), [`guards/validador-sql.ts`](../../../supabase/functions/chat/guards/validador-sql.ts), [`flujo/transiciones.ts`](../../../supabase/functions/chat/flujo/transiciones.ts) (catálogo cerrado). Pruebas: [`adversarias_test.ts`](../../../supabase/functions/chat/adversarias_test.ts), `validador-sql_test.ts`, 6 preguntas `FA-*` y 6 `ADV-*` de la evaluación (12 de 12 con el proveedor falso) |
| 3. Sin alucinaciones ante falta de información | Estados `FALTA_INFO`, `SIN_DATOS` y `ESCALAR` impuestos por código, verificador de cifras, preguntas sin respuesta posible en la evaluación | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md) | Código: [`guards/verificador-cifras.ts`](../../../supabase/functions/chat/guards/verificador-cifras.ts), [`nodos/verificador.ts`](../../../supabase/functions/chat/nodos/verificador.ts). Pruebas: `verificador-cifras_test.ts`; preguntas `SIN-001` a `SIN-006` (6 de 6 con el proveedor falso). Con el modelo real: pendiente |
| 4. Bitácora de ejecución | Tabla `agentes.agent_execution_log` con entrada, salida, herramientas, hora y consumo de cada ejecución de cada agente | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md#bitácora-de-ejecución) | Migración [`20261115100000_add_agent_execution_log.sql`](../../../supabase/migrations/20261115100000_add_agent_execution_log.sql); pgTAP [`agent_security.test.sql`](../../../supabase/tests/agent_security.test.sql); vista de costo `20261127122000_agentes_costo_ejecucion.sql`; consultas en [consultas-bitacora.md](../consultas-bitacora.md). Extracto de una corrida real: pendiente (`F8-C3`) |
| 5. Interfaz en aplicación web o conocida | Chat dentro de SGN Control | [02-arquitectura.md](02-arquitectura.md#interfaz) | Código: [`src/portal/pages/assistant/`](../../../src/portal/pages/assistant/), [`src/features/agents/`](../../../src/features/agents/). Pruebas: Vitest (63) y Playwright en [`e2e/`](../../../e2e/). Capturas y videos: [evidencias](../evidencias/2026-11-27/README.md) |
| 6. Construcción propia y declaración del uso de IA | Registro de uso de IA, componentes núcleo escritos por el equipo, un agente de dominio por persona, revisión cruzada | [09-equipo-y-ramas.md](09-equipo-y-ramas.md#construcción-propia-y-declaración-del-uso-de-ia) | [uso-ia.md](../uso-ia.md) al día. **Pendiente:** explicaciones [núcleo] por persona y revisión cruzada (ver [pendientes-humanos.md](../pendientes-humanos.md)) |
| Datos confidenciales: no subirlos a herramientas públicas | Desarrollo y evaluación con datos sintéticos en local; datos reales solo en un piloto con autorización escrita | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md#política-de-datos-y-proveedores-externos) | Seed sintético ([entorno-local.md](../entorno-local.md)); pruebas sin llamadas a OpenAI (`LLM_PROVIDER=fake`); autorización del piloto (`F1-T1`): pendiente |

## Entregables del curso y dónde se cubren

| Entregable | Contenido exigido | Documento o artefacto |
|---|---|---|
| Propuesta de proyecto | Tarea, línea base, métrica de éxito, diagrama de bloques con agentes, roles, herramientas, datos e interfaz | Este documento, [02](02-arquitectura.md) y [03](03-agentes-y-contrato.md) |
| Documento final | Arquitectura final | [02-arquitectura.md](02-arquitectura.md) actualizado con lo construido (Fase 9) |
| | Evidencia de los requerimientos | Tabla de requisitos de arriba con capturas, pruebas y enlaces a código |
| | Extracto de la bitácora | Consultas a `agentes.agent_execution_log` de corridas de evaluación (Fase 8) |
| | Medición del impacto antes y después | Línea base repetida con el sistema, en `docs/agentes/evaluacion.md` (Fase 8) |
| | Riesgos | [10-riesgos-y-adopcion.md](10-riesgos-y-adopcion.md) |
| | Plan de adopción | [10-riesgos-y-adopcion.md](10-riesgos-y-adopcion.md#plan-de-adopción) |
| Pitch | 10 minutos con demo en vivo y preguntas del panel | [Fase 9](../fases/fase-09-cierre.md): guion, demo sobre el entorno local y video de respaldo |

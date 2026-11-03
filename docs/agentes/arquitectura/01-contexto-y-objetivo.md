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

| Requisito del programa | Cómo se cubre | Dónde |
|---|---|---|
| 1. Multiagente: mínimo 3 agentes con roles diferenciados | Seis agentes de IA: comunicación, orquestador, analista y tres de dominio (Inventario, Ingresos, Eventos), sin solapamiento de funciones | [03-agentes-y-contrato.md](03-agentes-y-contrato.md) |
| 2. Gobernanza mínima | Prompt de sistema con alcance explícito, lista cerrada de herramientas, salidas estructuradas validadas por código, filtro de temas fuera de alcance | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md) |
| 3. Sin alucinaciones ante falta de información | Estados `FALTA_INFO`, `SIN_DATOS` y `ESCALAR` impuestos por código, verificador de cifras, preguntas sin respuesta posible en la evaluación | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md) |
| 4. Bitácora de ejecución | Tabla `agentes.agent_execution_log` con entrada, salida, herramientas, hora y consumo de cada ejecución de cada agente | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md#bitácora-de-ejecución) |
| 5. Interfaz en aplicación web o conocida | Chat dentro de SGN Control | [02-arquitectura.md](02-arquitectura.md#interfaz) |
| 6. Construcción propia y declaración del uso de IA | Registro de uso de IA, componentes núcleo escritos por el equipo, un agente de dominio por persona, revisión cruzada | [09-equipo-y-ramas.md](09-equipo-y-ramas.md#construcción-propia-y-declaración-del-uso-de-ia) |
| Datos confidenciales: no subirlos a herramientas públicas | Desarrollo y evaluación con datos sintéticos en local; datos reales solo en un piloto con autorización escrita | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md#política-de-datos-y-proveedores-externos) |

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

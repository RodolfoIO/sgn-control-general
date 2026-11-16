# Asistente multiagente de SGN Control

Chat dentro de SGN Control para consultar datos estructurados en lenguaje natural. Seis agentes de IA (comunicación, orquestador, analista y tres de dominio: Inventario, Ingresos y Eventos) viven en una Edge Function de Supabase y usan modelos de **OpenAI mediante la Responses API**. El SQL que generan se ejecuta con el JWT del usuario, así que las políticas RLS existentes siguen aplicando.

- Estado: propuesta aprobada para construir. Fase 0 implementada; Fase 1 en curso.
- Proveedor del modelo: OpenAI (decisión del dueño del producto, 2 de noviembre de 2026; ver [decisiones.md](decisiones.md), D-001).
- Rama base: `integracion/agentes-ia`. Nunca se hace PR ni *push* a `main`.

## Por dónde empezar

| Si eres... | Lee primero | Después |
|---|---|---|
| Integrante del equipo con una fase asignada | [fases/README.md](fases/README.md) y el archivo de tu fase | [arquitectura/02-arquitectura.md](arquitectura/02-arquitectura.md) y [arquitectura/09-equipo-y-ramas.md](arquitectura/09-equipo-y-ramas.md) |
| Dueño del producto o catedrático | [arquitectura/01-contexto-y-objetivo.md](arquitectura/01-contexto-y-objetivo.md) | [arquitectura/08-costos.md](arquitectura/08-costos.md), [arquitectura/10-riesgos-y-adopcion.md](arquitectura/10-riesgos-y-adopcion.md) |
| Agente de IA que ejecuta una fase | Skill `ejecutar-fase` (`.claude/skills/` para Claude Code, `.agents/skills/` para Codex); ejemplos en [fases/como-usar-la-skill.md](fases/como-usar-la-skill.md) | El archivo de la fase y los documentos que esa fase cita en "Lecturas obligatorias" |
| Quien levanta el entorno por primera vez | [entorno-local.md](entorno-local.md) | [00-descubrimiento.md](00-descubrimiento.md) |

## Mapa de documentos

### Arquitectura (`arquitectura/`)

| Archivo | Contenido |
|---|---|
| [01-contexto-y-objetivo.md](arquitectura/01-contexto-y-objetivo.md) | Problema, métrica de éxito, línea base, requisitos y entregables del curso |
| [02-arquitectura.md](arquitectura/02-arquitectura.md) | Diagrama sobre Supabase, flujo de una consulta y decisiones de diseño |
| [03-agentes-y-contrato.md](arquitectura/03-agentes-y-contrato.md) | Rol, herramientas, límites y modelo de cada agente; contrato JSON entre agentes y de `/chat` |
| [04-gobernanza-y-seguridad.md](arquitectura/04-gobernanza-y-seguridad.md) | Anti-alucinación, filtros, seguridad del SQL, RPC, bitácora y política de datos |
| [05-proveedor-openai.md](arquitectura/05-proveedor-openai.md) | Interfaz `LLMProvider`, adaptador de OpenAI, proveedor falso, configuración y variables |
| [06-herramientas-y-componentes.md](arquitectura/06-herramientas-y-componentes.md) | Servicios y librerías externas; componentes por crear y su dueño |
| [07-alternativas.md](arquitectura/07-alternativas.md) | Opciones evaluadas, comparativa y criterios para cambiar de opción |
| [08-costos.md](arquitectura/08-costos.md) | Supuestos, precios de OpenAI, costo por configuración y cómo reducirlo |
| [09-equipo-y-ramas.md](arquitectura/09-equipo-y-ramas.md) | Carriles A, B y C, contratos congelados, ramas, construcción propia y uso de IA |
| [10-riesgos-y-adopcion.md](arquitectura/10-riesgos-y-adopcion.md) | Riesgos con mitigación y plan de adopción |
| [11-estrategia-de-pruebas.md](arquitectura/11-estrategia-de-pruebas.md) | Capas de prueba (Deno, Vitest, pgTAP, Playwright, evaluación), comandos y CI |

### Fases (`fases/`)

[fases/README.md](fases/README.md) tiene el resumen, el calendario, los hitos y la definición de terminado común. Un archivo por fase, del [fase-00](fases/fase-00-entorno-local.md) al [fase-09](fases/fase-09-cierre.md).

### Operación y registro

| Archivo | Contenido |
|---|---|
| [entorno-local.md](entorno-local.md) | Cómo levantar el entorno Docker con datos sintéticos |
| [00-descubrimiento.md](00-descubrimiento.md) | Hallazgos del análisis del repositorio que condicionan el plan |
| [decisiones.md](decisiones.md) | Registro de decisiones (qué, cuándo, por qué, quién) |
| [uso-ia.md](uso-ia.md) | Registro obligatorio del uso de IA por componente |
| [arquitecturas.html](arquitecturas.html) | Página explicativa del 28 de octubre de 2026. **Histórica**: muestra la API de Claude; la arquitectura vigente está en `arquitectura/` |

Se crearán durante el proyecto: `dominios.md` (Fase 1), `evaluacion.md` (Fase 8) y `guia-usuario.md` (Fase 9).

## Convenciones de estos documentos

- Cada documento es autocontenido y empieza con una línea de propósito. Las referencias cruzadas usan rutas relativas.
- Las tareas de fase tienen identificador estable `F<fase>-<carril><n>` (por ejemplo, `F4-A2`). Úsalo en ramas, commits y PR.
- Las tareas marcadas **[núcleo]** son las que cada integrante debe entender y poder defender; la IA puede escribirlas, pero debe explicarlas a la persona y registrarlas en `uso-ia.md` (ver [09-equipo-y-ramas.md](arquitectura/09-equipo-y-ramas.md#construcción-propia-y-declaración-del-uso-de-ia)).
- Precios, límites de servicios y versiones de librerías se marcan con su fecha de verificación y deben reverificarse antes de decidir.

## Fuentes

- Precios de la API de OpenAI (verificado el 2 nov 2026): <https://developers.openai.com/api/docs/pricing>
- Modelos `gpt-6-luna` y `gpt-6.1-sol`: <https://developers.openai.com/api/docs/models/gpt-6-luna>, <https://developers.openai.com/api/docs/models/gpt-6.1-sol>
- Salidas estructuradas (Responses API y Zod): <https://developers.openai.com/api/docs/guides/structured-outputs>
- Uso de datos de la API: <https://developers.openai.com/api/docs/guides/your-data>
- Supabase *self-hosting* con Docker: <https://supabase.com/docs/guides/self-hosting/docker>
- Programa del curso Data Science at Work, Cuarto Ciclo 2026 (`Programa_DSatWork2026.pdf`).

## Historial

| Fecha | Cambio |
|---|---|
| 21 oct 2026 | Primera versión (un solo archivo, `propuesta-arquitectura-sgn-control.md`) |
| 26 oct 2026 | Arquitectura sobre Supabase, herramientas y plan en tres carriles |
| 28 oct 2026 | Revisión contra el programa del curso: API de Claude, orquestador como agente, política de datos, Fase 0 con Docker |
| 30 oct 2026 | Fase 0 implementada |
| 2 nov 2026 | Cambio de proveedor a OpenAI (D-001), validación completa del contenido y división en esta carpeta; fases con responsables, tareas y pruebas; skill `ejecutar-fase` |
| 13 nov 2026 | D-010: flujo propio con forma de grafo (nodos puros, tabla de transiciones, dominios en paralelo); LangGraph como alternativa preparada con criterios; LangChain y OpenRouter evaluados y no adoptados |

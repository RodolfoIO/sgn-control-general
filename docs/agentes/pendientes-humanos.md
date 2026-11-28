# Pendientes humanos

Lo que falta del plan al 27 nov 2026 y solo pueden hacer personas. Todo lo demás está construido y verificado con `LLM_PROVIDER=fake` (resumen en [fases/README.md](fases/README.md#resumen)). Dueños según [fases/README.md](fases/README.md#asignación-de-personas): Rodolfo (carril A y dueño del producto), Angel (B), Cristian (C), Manuel (orquestación de los agentes).

## Decisiones y aprobaciones

| Qué | Tarea o referencia | Dueño | Se desbloquea |
|---|---|---|---|
| Aprobar `dominios.md` (vistas, columnas, excepción de `descripcion`) y anotar fecha y nombre | `F1-C2`, D-008, D-018 | Rodolfo con Cristian | Cierre de la Fase 1; las vistas dejan de ser borrador |
| Aprobar, cambiar o rechazar las decisiones propuestas D-012 a D-024 | [decisiones.md](decisiones.md) | D-013 y D-014 a D-018, D-022: Rodolfo; D-019: Rodolfo y Cristian; D-020 y D-023: Cristian; D-021 y D-024: el equipo; D-012: el equipo | Pasar de «propuesta» a «vigente» |
| Decidir la configuración final de modelos (D-009) y revisar D-010 (LangGraph) con latencias reales | `F8-T1`, `F8-B2` | El equipo, con la evaluación | H4 |

## Datos, cuentas y autorizaciones

| Qué | Tarea | Dueño |
|---|---|---|
| Medir la línea base (5 a 8 consultas reales con método, clicks, tiempo y personas) | `F1-C1` | Cristian con el dueño del producto |
| Solicitar la autorización escrita del piloto con datos reales (alcance, proveedor, retención de la bitácora, términos) | `F1-T1` | Rodolfo |
| Crear la organización y el proyecto en OpenAI, llaves por entorno, presupuesto y alertas | `F1-T2` | Rodolfo o el responsable técnico |
| Comprobar en producción el `statement_timeout` del rol `authenticated` antes del piloto | D-017, [límites conocidos](arquitectura/10-riesgos-y-adopcion.md#límites-conocidos) | Rodolfo |

## Corridas con el modelo real (necesitan llave y presupuesto)

| Qué | Tarea | Dueño |
|---|---|---|
| Spike con la llave: latencia de 5 llamadas seguidas frente a 3 en paralelo, y el SDK `openai` con `zodTextFormat` contra la API | `F2-B1` | Angel |
| Pruebas manuales con OpenAI: 10 preguntas para ajustar prompts, batería adversaria y las sin respuesta posible | `F3`, `F5`, `F6` (criterios abiertos) | Angel |
| Corridas con `LLM_PROVIDER=openai`: tres configuraciones, 3 repeticiones cada una; anotar el gasto del panel de OpenAI | `F8-T1` | Cristian con quien tenga la llave |
| Repetir la línea base con el sistema (clicks y tiempo) | `F8-C2` | Cristian |
| Medir p50 y p95 por nodo con la bitácora y registrar el resultado en D-010 | `F8-B2` | Angel |
| Informe final con tablas, extracto de bitácora y decisión D-009 | `F8-C3` | Cristian |
| Prueba de humo con el modelo real el día anterior a la demo | `F9-T4` | Cristian y Angel |

## Explicaciones [núcleo]

Las tareas [núcleo] tienen código y pruebas, pero **no se cierran** hasta que la persona recibe la explicación (diseño, flujo, casos límite, alternativas descartadas, pruebas y preguntas probables del pitch) y confirma que la entiende. Anotarlo en [uso-ia.md](uso-ia.md) y en el PR.

| Tarea | Qué es | Persona |
|---|---|---|
| `F4-B1` | Validador de SQL (`guards/validador-sql.ts`) | Angel |
| `F4-B4` | Plantilla de agente de dominio (Inventario) | Angel |
| `F3-B4` | Tabla de transiciones y ejecutor del orquestador | Angel |
| `F5-B3` | Verificador de cifras | Angel |
| `F3-B1` | Prompt del agente de comunicación | Angel |
| `F3-B3` | Prompt del orquestador y catálogo de dominios | Angel |
| `F5-B1` | Prompt del analista | Angel |
| Agente de dominio Ingresos (`F4-A5`) | Cada integrante debe poder explicar el agente de su dominio (criterio de la Fase 4) | Rodolfo |
| Agente de dominio Eventos (`F4-C1`) | Ídem | Cristian |

## Revisión y entrega

| Qué | Tarea | Dueño |
|---|---|---|
| Revisión cruzada de los PR de cada carril por una persona de otro carril (A revisa B, B revisa C, C revisa A como propuesta) | Definición de terminado | Las tres personas |
| Revisión de seguridad de la RPC y del validador, anotada en el PR | `F4` (criterio abierto) | Rodolfo y Angel |
| Congelar los contratos tras revisar las extensiones de B (D-013) | `F2-T1` | Rodolfo, Angel y Cristian |
| Cierre de `F9-T2`: `uso-ia.md` completo (campos «pendiente» y «completar») y revisado por los tres | `F9-T2` | Las tres personas |
| Pitch de 10 minutos: guion, demo en vivo sobre el compose, video de respaldo y ensayo con preguntas cruzadas | `F9-T3` | Cristian y todos |
| Revisar la evidencia en `evidencias/2026-11-27/` y confirmar los E2E en verde | `F2-C4`, Fase 7 | Cristian |
| Decidir qué hacer con el lint heredado (50 errores previos en `src/`) | [límites conocidos](arquitectura/10-riesgos-y-adopcion.md#límites-conocidos) | El equipo |
| Prueba del arranque desde un clon limpio en menos de 15 minutos, anotando nombre y tiempo | Criterio de la Fase 0 | Cada integrante |
| PR de `integracion/agentes-ia` hacia `main` y su *merge* | `F9-T5` | El dueño del producto decide y hace el *merge*; el equipo prepara el PR |

## Cómo activar OpenAI después

Solo cuando `F1-T2` esté hecha (hay cuenta, proyecto, llave y presupuesto con alertas):

1. Copia `.env.docker.example` a `.env.docker` (ya está ignorado por git).
2. Pon en `.env.docker`:

   ```text
   LLM_PROVIDER=openai
   OPENAI_API_KEY=<llave del proyecto de desarrollo>
   ```

3. Reinicia los servicios para que la función lea las variables: `docker compose up -d --force-recreate functions`.
4. Comprueba una pregunta en el chat y revisa en `agentes.agent_execution_log` los tokens y el estado.
5. Corre la evaluación: `npm run eval -- --config <nombre> --repeticiones 3` por cada configuración ([evaluacion.md](evaluacion.md#2-cómo-correr)).

Reglas:

- La llave vive **solo** en `.env.docker` (desarrollo) o en los secretos de Supabase (despliegue). **Nunca** en variables `VITE_*`, en el repositorio ni en el chat.
- Las pruebas automatizadas y el CI siguen con `LLM_PROVIDER=fake`; no llaman a OpenAI.
- Usa solo datos sintéticos hasta tener la autorización del piloto (`F1-T1`).
- Antes de una demo, repite la prueba de humo (`F9-T4`): modelo disponible, llave válida y presupuesto.
- Detalle de variables y modelos en [arquitectura/05-proveedor-openai.md](arquitectura/05-proveedor-openai.md).

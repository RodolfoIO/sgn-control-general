# Fase 8: Evaluación, costos y decisión de configuración

| Ficha | |
|---|---|
| Responsable | Carril C |
| Participan | A (costos desde la bitácora), B (endurecimiento y reintentos) |
| Estado | En curso: infraestructura y corrida `fake-rpc` hechas (27 nov); faltan las corridas con OpenAI (F8-T1) |
| Fechas | 21 dic 2026–8 ene 2027 (script desde el 14 dic) |
| Depende de | H3 y `preguntas.json` |
| Cierra con | **H4** |

## Objetivo

Medir con el modelo real cuánto acierta el sistema, cuánto tarda y cuánto cuesta, compararlo con la línea base y decidir la configuración final de modelos (D-009).

## Lecturas obligatorias

- [../arquitectura/08-costos.md](../arquitectura/08-costos.md)
- [../arquitectura/07-alternativas.md](../arquitectura/07-alternativas.md#criterios-para-cambiar-de-opción-o-de-configuración)

## Tareas

- [x] `F8-C1` Script `evaluacion/run.ts`: ejecuta `preguntas.json` contra `/chat` del compose con cada usuario indicado, compara estado y valor con tolerancia, y guarda resultados por corrida en `evaluacion/resultados/<fecha>-<config>.json`. — *Hecho 27 nov con IA; corrida `fake-rpc` 49/49; pendiente revisión de Cristian*
- [x] `F8-A1` Consulta de costo por `trace_id` y por agente desde la bitácora con los precios de `08-costos.md`; tasa de aciertos de caché. — *Hecho 27 nov con IA; vista `agentes.costo_ejecucion` y consultas de costo y caché en `../consultas-bitacora.md`; pendiente revisión de Rodolfo*
- [ ] `F8-T1` **[humano]** Corridas con `LLM_PROVIDER=openai` para al menos tres configuraciones (inicial, Luna + Terra, Luna + Sol solo en dominio), 3 repeticiones cada una. Requiere llave y presupuesto disponibles.
- [ ] `F8-C2` Repetir la tabla de línea base con el sistema (clicks y tiempo).
- [ ] `F8-B1` Endurecimiento según los resultados: reintentos, límites de tiempo, mensajes de error. — *Base lista (14 nov): reintentos 429/5xx, timeouts por agente y presupuesto global; ajuste final con resultados de F8-T1.*
- [ ] `F8-B2` Revisar los criterios de adopción de LangGraph de D-010 con las latencias p50/p95 por nodo medidas en la bitácora y el estado del orquestador. Registrar el resultado en D-010. Si se cumple algún criterio, planear la migración (modo plan) con pruebas de equivalencia, sin ejecutarla dentro de esta fase. — *Consultas listas en `consultas-bitacora.md`; falta la corrida de F8-T1.*
- [ ] `F8-C3` Informe `docs/agentes/evaluacion.md`: aciertos, rechazos correctos, `SIN_DATOS` correctos, tiempo p50/p95 total y por nodo, costo por consulta por configuración, comparación con línea base, extracto de bitácora y decisión D-009.

## Pruebas automatizadas

- El script de evaluación tiene pruebas con el proveedor falso (una corrida completa con escenarios produce métricas conocidas).
- CI sigue sin llamar a OpenAI.

## Criterios de aceptación (H4)

- [ ] Informe con tablas de resultados por configuración y repetición.
- [ ] Decisión D-009 registrada con su justificación de costo y calidad.
- [ ] Revisión de D-010 (LangGraph) registrada con datos de latencia.
- [ ] Gasto total en OpenAI dentro del presupuesto (anotar cifra del panel de uso).

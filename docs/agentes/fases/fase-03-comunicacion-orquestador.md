# Fase 3: Agentes de comunicación y orquestador

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participa | C (escenarios del proveedor falso y casos E2E) |
| Estado | Hecha con proveedor falso (27 nov); [núcleo] pendientes de explicación y prueba manual con OpenAI |
| Fechas | 9–20 nov 2026 |
| Depende de | Fase 2 (H1) |
| Desbloquea | Fase 4 (el orquestador invoca dominios), Fase 6 |

## Objetivo

Que el sistema entienda la pregunta, rechace lo que está fuera de alcance, pida lo que falta y decida qué dominios intervienen, con el flujo controlado por código.

## Lecturas obligatorias

- [../arquitectura/03-agentes-y-contrato.md](../arquitectura/03-agentes-y-contrato.md)
- [../arquitectura/04-gobernanza-y-seguridad.md](../arquitectura/04-gobernanza-y-seguridad.md#gobernanza-y-anti-alucinación)
- `docs/agentes/dominios.md` (borrador de la Fase 1, para el catálogo)

## Tareas

- [ ] `F3-B1` **[núcleo]** Prompt de sistema del agente de comunicación: alcance, detección de ambigüedad (`FALTA_INFO` con `faltante`) y clasificación `en_alcance`/`motivo`. En `supabase/functions/chat/agents/comunicacion/prompt.md`. — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
- [x] `F3-B2` Agente de comunicación como nodo puro `comunicacion_entrada`: llamada al `LLMProvider` (vía `ContextoNodo`) con su esquema. Lista de temas denegados en `guards/temas-denegados.json`.
- [ ] `F3-B3` **[núcleo]** Prompt del orquestador y catálogo de dominios (`domains/catalogo.ts`, generado desde `dominios.md`). — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
- [ ] `F3-B4` **[núcleo]** Flujo del orquestador en código (D-010), en dos piezas: — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
  - Tabla de transiciones en `flujo/transiciones.ts`: valida el plan contra el catálogo cerrado y rechaza dominios inexistentes o un plan vacío.
  - Ejecutor genérico en `flujo/ejecutor.ts`: recorre la tabla hasta `fin`, fusiona el estado, aplica el reintento uniforme, corta con `ESCALAR` al superar el máximo de pasos y registra un nodo por fila de bitácora.
  - El nodo `dominios` ejecuta los dominios del plan en paralelo con `Promise.all` y aplica la regla de combinación. Los dominios todavía responden con un doble.
- [x] `F3-B5` Nodo `comunicacion_salida`: formato de la respuesta final.
- [x] `F3-C1` Escenarios del proveedor falso para: pregunta clara de cada dominio, ambigua, fuera de alcance y entre dominios. Casos Playwright de la Fase 3. — *Hecho 27 nov con IA; escenarios del proveedor falso con SQL real y casos Playwright (`e2e/chat-estados.spec.ts`); pendiente revisión de Cristian*

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Deno | Enrutamiento por dominio con respuestas simuladas; plan con dominio inexistente rechazado; plan vacío → `FALTA_INFO`; fuera de alcance → `FUERA_DE_ALCANCE` sin llamar a dominios; salida inválida del modelo → un reintento y luego `ESCALAR`; bitácora con un registro por nodo; cada fila de la tabla de transiciones tiene una prueba; superar el máximo de pasos → `ESCALAR`; cada nodo probado aislado con un `ContextoNodo` falso; dos dominios simulados con demora tardan cerca de la mayor demora, no la suma; regla de combinación (`ESCALAR` > `FALTA_INFO` > todos `SIN_DATOS` > `OK` parcial) |
| Playwright | Ambigua muestra `FALTA_INFO` con campo de respuesta; ajena muestra rechazo con motivo |
| Manual con OpenAI | 10 preguntas de `preguntas.json` con `LLM_PROVIDER=openai` para ajustar prompts; tokens anotados en el PR |

## Criterios de aceptación

- [x] Todas las pruebas Deno y E2E de la fase pasan con el proveedor falso. — *Deno (601) y Playwright (21) en verde el 27 nov*
- [x] Ninguna ruta de código permite invocar un dominio que no esté en el catálogo (demostrado por prueba). — *Probado en `flujo/transiciones_test.ts` (plan vacío o dominio inexistente)*
- [ ] En la prueba manual, las preguntas fuera de alcance de `preguntas.json` se rechazan y las ambiguas piden información. — *Depende del modelo real (F8-T1); con el proveedor falso las 6 fuera de alcance y la ambigua se resuelven bien*
- [ ] Prompts escritos por el equipo y declarados en `uso-ia.md`. — *Los prompts [núcleo] los escribió la IA; se cierra cuando Angel confirme la explicación*
- [ ] Ningún nodo produce efectos fuera de su `ContextoNodo` (revisado en el PR).
- [ ] En el PR de `F3-B4` se anota el tamaño del orquestador (transiciones + ejecutor) y si se cumple algún criterio de adopción de LangGraph de D-010.

## Fuera de alcance

- Generación de SQL (Fase 4) y analista (Fase 5).

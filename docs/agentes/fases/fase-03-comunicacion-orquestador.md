# Fase 3: Agentes de comunicación y orquestador

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participa | C (escenarios del proveedor falso y casos E2E) |
| Estado | Por iniciar |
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

- [ ] `F3-B1` **[núcleo]** Prompt de sistema del agente de comunicación: alcance, detección de ambigüedad (`FALTA_INFO` con `faltante`) y clasificación `en_alcance`/`motivo`. En `supabase/functions/chat/agents/comunicacion/prompt.md`.
- [ ] `F3-B2` Agente de comunicación: llamada al `LLMProvider` con su esquema y bitácora. Lista de temas denegados en `guards/temas-denegados.json`.
- [ ] `F3-B3` **[núcleo]** Prompt del orquestador y catálogo de dominios (`domains/catalogo.ts`, generado desde `dominios.md`).
- [ ] `F3-B4` **[núcleo]** Flujo del orquestador en código: validar el plan contra el catálogo cerrado, rechazar dominios inexistentes o plan vacío, ejecutar los pasos y cortar en el primer estado que no sea `OK`. Los dominios todavía responden con un doble.
- [ ] `F3-B5` Formato de salida del agente de comunicación (respuesta final).
- [ ] `F3-C1` Escenarios del proveedor falso para: pregunta clara de cada dominio, ambigua, fuera de alcance y entre dominios. Casos Playwright de la Fase 3.

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Deno | Enrutamiento por dominio con respuestas simuladas; plan con dominio inexistente rechazado; plan vacío → `FALTA_INFO`; fuera de alcance → `FUERA_DE_ALCANCE` sin llamar a dominios; salida inválida del modelo → un reintento y luego `ESCALAR`; bitácora con un registro por agente |
| Playwright | Ambigua muestra `FALTA_INFO` con campo de respuesta; ajena muestra rechazo con motivo |
| Manual con OpenAI | 10 preguntas de `preguntas.json` con `LLM_PROVIDER=openai` para ajustar prompts; tokens anotados en el PR |

## Criterios de aceptación

- [ ] Todas las pruebas Deno y E2E de la fase pasan con el proveedor falso.
- [ ] Ninguna ruta de código permite invocar un dominio que no esté en el catálogo (demostrado por prueba).
- [ ] En la prueba manual, las preguntas fuera de alcance de `preguntas.json` se rechazan y las ambiguas piden información.
- [ ] Prompts escritos por el equipo y declarados en `uso-ia.md`.

## Fuera de alcance

- Generación de SQL (Fase 4) y analista (Fase 5).

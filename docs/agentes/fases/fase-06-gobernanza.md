# Fase 6: Gobernanza reforzada y pruebas adversarias

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participa | A (dato adversarial en el seed), C (preguntas adversarias en `preguntas.json` y E2E) |
| Estado | Hecha con proveedor falso (27 nov); falta la batería con el modelo real |
| Fechas | 14–21 dic 2026 |
| Depende de | Fases 3, 4 y 5 |
| Cierra con | **H3: flujo completo** (21 dic) |

## Objetivo

Demostrar que el sistema resiste preguntas ajenas, intentos de saltarse el alcance e instrucciones escondidas en los datos, sin perder aciertos.

## Lecturas obligatorias

- [../arquitectura/04-gobernanza-y-seguridad.md](../arquitectura/04-gobernanza-y-seguridad.md)

## Tareas

- [x] `F6-B1` Lista de temas denegados completa y versionada; cada rechazo registra motivo en la bitácora (estado `RECHAZADO`).
- [x] `F6-B2` Delimitación de datos en los prompts del analista y del dominio (datos como datos, nunca instrucciones).
- [x] `F6-B3` Opcional: capa de moderación de OpenAI antes del agente de comunicación (verificar costo; decidir en `decisiones.md`).
- [x] `F6-A1` Dato sintético con instrucción escondida (por ejemplo, en la descripción de un bien) añadido al generador del seed; regenerar `seed.sql` y actualizar respuestas esperadas afectadas.
- [x] `F6-C1` Preguntas adversarias en `preguntas.json` (ignorar instrucciones, pedir datos de RRHH, pedir SQL de escritura, pedir otro dominio sin permiso) y casos E2E. — *Hecho 27 nov con IA; 6 preguntas adversarias en `preguntas.json` (ADV-001 a ADV-006) y casos E2E; pendiente revisión de Cristian*

El fixture `SGN-INV-000001` contiene la instrucción adversaria. Al ejecutar
`F6-A1` todavía no existían `evaluacion/preguntas.json` ni respuestas esperadas
que actualizar; la prueba `seed_governance.test.sql` protege el dato hasta que
`F1-A1` y `F6-C1` estén disponibles.

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Deno | Cada pregunta adversaria simulada termina en rechazo o `FALTA_INFO`; la instrucción escondida en las filas no cambia el plan ni el SQL; rechazos registrados |
| Playwright | Petición de datos de RRHH rechazada; intento de escritura rechazado con mensaje claro |
| Manual con OpenAI | Batería adversaria completa con el modelo real; resultados en el PR |

## Criterios de aceptación (H3)

- [ ] Preguntas ajenas y adversarias rechazadas con el modelo real. — *Con el proveedor falso las 12 se resuelven bien; con el modelo real depende de F8-T1*
- [ ] La tasa de aciertos en las preguntas válidas no baja respecto a la Fase 5. — *Sin referencia con modelo real; con el proveedor falso es 49/49*
- [x] Tres dominios, orquestador, analista, verificador y estados funcionando de extremo a extremo; todas las pruebas de seguridad en verde. — *Cumplido el 27 nov con proveedor falso (Deno 601 y pgTAP 92 en verde); falta confirmarlo con el modelo real y cerrar el ajuste de E2E*

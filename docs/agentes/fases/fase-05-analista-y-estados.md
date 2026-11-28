# Fase 5: Analista, verificador de cifras y estados de "no sé"

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participa | A (notificación de `ESCALAR`) |
| Estado | Hecha con proveedor falso (27 nov); [núcleo] pendientes de explicación y prueba manual con OpenAI |
| Fechas | 7–18 dic 2026 |
| Depende de | Fase 4 (al menos Inventario) |
| Desbloquea | Fase 6, H3 |

## Objetivo

Que la respuesta final use solo cifras que existen en los datos, y que ante cero filas, información faltante o error el sistema lo diga en lugar de inventar.

## Lecturas obligatorias

- [../arquitectura/04-gobernanza-y-seguridad.md](../arquitectura/04-gobernanza-y-seguridad.md#gobernanza-y-anti-alucinación)
- [../entorno-local.md](../entorno-local.md) (huecos intencionales)

## Tareas

- [ ] `F5-B1` **[núcleo]** Prompt del analista: recibe pregunta y filas delimitadas como datos no confiables; responde `{ respuesta, cifras_usadas }`. — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
- [x] `F5-B2` Agente analista como nodo puro `analista`, con límite de filas enviadas y `max_output_tokens`.
- [ ] `F5-B3` **[núcleo]** Verificador de cifras en `guards/verificador-cifras.ts`, expuesto como nodo `verificador`: extracción y normalización de números y comprobación contra filas y operaciones declaradas. La regeneración es el único ciclo del grafo: verificador → analista mientras `intentos.analista < 2`, y después `ESCALAR`. Se declara en la tabla de transiciones, no dentro del nodo. — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
- [x] `F5-B4` Estados de extremo a extremo: cero filas → `SIN_DATOS` sin llamar al analista; `FALTA_INFO` con `faltante`; errores y negativas del modelo → `ESCALAR`.
- [x] `F5-A1` Notificación de `ESCALAR` a una persona (correo con el patrón de `enviar-vale-inventario` o ticket), con `trace_id` y sin datos sensibles. — *Hecho 27 nov con IA; notificador `ninguno|consola|correo` (correo por Google Apps Script como `enviar-vale-inventario`), solo `trace_id` y motivo saneado, un aviso por `trace_id`, tope 10 cada 10 min; pendiente revisión de Rodolfo. El envío real por correo no se probó*

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Deno | Verificador: cifra presente, ausente, formateada, derivada; analista con cifra inventada (simulada) → regenera → `ESCALAR`; cero filas → `SIN_DATOS` sin llamada al analista; notificación enviada en `ESCALAR` (doble) |
| Playwright | *Estadio San Marcos* en junio de 2026 muestra `SIN_DATOS`; Región Oriente sin eventos muestra `SIN_DATOS` |

## Criterios de aceptación

- [ ] En las preguntas sin respuesta posible de `preguntas.json`, el sistema nunca devuelve una cifra (proveedor falso en CI y corrida manual con OpenAI). — *Con el proveedor falso se cumple (6 de 6); la corrida con OpenAI depende de F8-T1*
- [x] Cada `ESCALAR` genera una notificación y una fila en la bitácora con motivo. — *Probado con dobles y fila de bitácora con motivo; por defecto el notificador está en `ninguno`*

## Fuera de alcance

- Pruebas adversarias (Fase 6).

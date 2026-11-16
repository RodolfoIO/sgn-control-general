# Bloqueos, orden de ejecución y paralelismo

Complementa el [README de fases](README.md). Responde tres preguntas: qué tiene que estar hecho para que cada persona pueda avanzar, en qué orden se ejecutan las fases y cuáles corren en paralelo. Las dependencias salen de las fichas de cada fase y de los contratos de [09-equipo-y-ramas.md](../arquitectura/09-equipo-y-ramas.md).

Convención: `A` = Rodolfo, `B` = Angel, `C` = Cristian. Un **bloqueo duro** impide empezar; un **bloqueo blando** se salva trabajando contra un doble (cliente de base falso, proveedor falso, `/chat` simulado) y se pierde solo la integración real.

## Orden de ejecución de las fases

```mermaid
flowchart LR
  F0[F0 Entorno<br/>hecha] --> F1[F1 Línea base<br/>y dominios]
  F0 --> F2[F2 Esqueleto<br/>y contratos]
  F2 -->|H1| F3[F3 Comunicación<br/>y orquestador]
  F2 --> F7[F7 Frontend<br/>chat simulado]
  F1 -->|dominios.md| F4[F4 Vistas, RPC,<br/>validador, dominios]
  F3 --> F4
  F4 -->|H2| F5[F5 Analista<br/>y estados]
  F4 -->|H2| F7b[F7 Integración<br/>real]
  F3 --> F6[F6 Gobernanza]
  F4 --> F6
  F5 --> F6
  F6 -->|H3| F8[F8 Evaluación]
  F1 -->|preguntas.json| F8
  F8 -->|H4| F9[F9 Cierre]
```

### Qué corre en paralelo

| Ventana | Fases en paralelo | Por qué se puede |
|---|---|---|
| 26 oct–20 nov | **F1** (C + dueño del producto) con **F2** y **F3** (B) | F1 no toca código; F2 y F3 solo necesitan el entorno de la F0 |
| 3–9 nov | **F2-A**, **F2-B** y **F2-C** entre sí | Tras congelar contratos (`F2-T1`, 4 nov), cada carril usa un doble del otro |
| 9 nov–11 dic | **F7** (C, simulado) con **F3**, **F4** y **F5** | C solo necesita el contrato y el modo simulado `F2-C2` |
| 16 nov–21 dic | **F4-A** (vistas, RPC), **F4-B** (validador) y **F4-C** (Eventos) | Cada uno trabaja en directorios distintos; se unen en H2 |
| 7–18 dic | **F5** (B) con **F4-A5/F4-C1** (Ingresos y Eventos) | F5 solo necesita Inventario completo, no los tres dominios |
| 14–21 dic | **F6** con el final de **F5** y el script de **F8-C1** | El script solo necesita `preguntas.json` y un `/chat` que responda |

### Qué es estrictamente secuencial

1. **F0 → F2.** Sin entorno no hay nada.
2. **`F2-T1` (4 nov) → todo lo demás de F2.** Es el único punto con los tres bloqueados; por eso va primero.
3. **H1 → F3.** El orquestador necesita el `/chat` de eco, el `LLMProvider` y la bitácora.
4. **F1 (`dominios.md`) + F4-A1 (decisión D-007) → F4-A2 (vistas).** No se crean vistas con columnas sin aprobar.
5. **F4-A3 (RPC) + F4-B1 (validador) → H2.** Sin ambos no hay consulta real.
6. **F4-B4 (Inventario) → F4-A5 y F4-C1 (Ingresos y Eventos).** Inventario es la plantilla.
7. **H3 → F8 → H4 → F9.**

## Timeline de bloqueos por persona

Cada fila dice qué puede hacer la persona **ya**, qué la bloquea y quién la desbloquea.

### A: Rodolfo (datos y seguridad)

| Cuándo | Tarea | Necesita antes | ¿Bloqueo? | Lo desbloquea |
|---|---|---|---|---|
| 3 nov | `F2-A1` bitácora y función de registro | `F2-T1` (estructura de la bitácora) | Duro, 1 día | Reunión de contratos (todos) |
| 3 nov | `F2-A4` corregir `crear-usuario` | Nada | Ninguno | — (tarea independiente) |
| 9–20 nov | `F1-A1` respuesta esperada de cada pregunta con SQL sobre el seed | `F1-C4` (las preguntas) y el seed estable | Duro | C |
| 3–9 nov | `F2-A2`, `F2-A3` permiso `asistente` y pgTAP | `F2-A1` | Duro, interno | A mismo |
| 15 nov | `F4-A1` decidir D-007 **(hecha)** | Spike de B (`F2-B1`) sobre el parser y el tiempo de ejecución | Blando | B entrega el resultado del spike |
| 16 nov | `F4-A2` vistas de Inventario | `dominios.md` aprobado (F1) y `F4-A1` | **Duro** | C + dueño del producto (F1) y A |
| 23 nov | `F4-A3` RPC `agentes_ejecutar_consulta` | `F2-T1` (firma) y `F4-A1` | Duro | A mismo |
| 23 nov | `F4-A4` pgTAP de seguridad | `F4-A3` | Duro | A mismo |
| 7 dic | `F4-A5` agente Ingresos | `F4-B4` (plantilla de Inventario) y vistas de Ingresos | **Duro** | B |
| 7 dic | `F5-A1` notificación `ESCALAR` | Estado `ESCALAR` de `F5-B4` | Blando | B |
| 14 dic | `F6-A1` dato sintético con instrucción escondida | Nada | Ninguno | — |
| 21 dic | `F8-A1` costos por `trace_id` | Bitácora con datos de corridas reales | Duro | B y C (corridas de `F8-T1`) |

**Cuello de botella de A:** `dominios.md` (`F1-C2`). Si no está aprobado antes del 16 nov, A solo puede adelantar la RPC y las pruebas.

### B: Angel (backend de agentes)

| Cuándo | Tarea | Necesita antes | ¿Bloqueo? | Lo desbloquea |
|---|---|---|---|---|
| 3 nov | `F2-B1` spike Deno | Nada | Ninguno | — |
| 4–9 nov | `F2-B2`, `F2-B3` `/chat` de eco y `LLMProvider` | `F2-T1` y `F2-A1` (la bitácora, para registrar) | Blando | A; mientras, bitácora falsa |
| 9 nov | `F3-B1`–`F3-B5` comunicación y orquestador | **H1** | **Duro** | A, B y C (cierre de F2) |
| 9 nov | `F3-B3` catálogo de dominios | `dominios.md` | Duro | C + dueño del producto (F1) |
| 16 nov | `F4-B1`, `F4-B2` validador de SQL | Spike `F2-B1` (parser) | Duro | B mismo |
| 16–30 nov | `F4-B3` cliente de la RPC con JWT | `F4-A3` | Blando | A; mientras, cliente de base falso |
| 30 nov | `F4-B4` agente Inventario | Vistas `F4-A2`, validador `F4-B1`, `F3-B4` | **Duro** | A (vistas) |
| 7 dic | `F5-B1`–`F5-B4` analista y verificador | Inventario funcionando (`F4-B4`) | Duro | B mismo |
| 14 dic | `F6-B1`–`F6-B3` gobernanza | F3, F4 y F5 | Duro | B mismo |
| 21 dic | `F8-B1` endurecimiento | Resultados de la evaluación | Duro | C (`F8-T1`) |

**Cuello de botella de B:** A (vistas y RPC) para el 30 nov. Es la dependencia que decide si H2 llega el 7 dic.

### C: Cristian (frontend, producto y evaluación)

| Cuándo | Tarea | Necesita antes | ¿Bloqueo? | Lo desbloquea |
|---|---|---|---|---|
| 26 oct | `F1-C1` línea base y `F1-C2` `dominios.md` (D-008) | Nada; `F1-C2` requiere al dueño del producto | Duro (humano) | Rodolfo, como dueño del producto |
| 3 nov | `F2-C1`–`F2-C4` página, Vitest, Playwright, CI | `F2-T1` (forma de `/chat`) | Blando | Reunión de contratos |
| 9 nov | `F1-C3` formato y `F1-C4` preguntas | `F1-C2` aprobado | Duro | Dueño del producto (Rodolfo) |
| 9 nov | `F7-C1`–`F7-C4`, `F7-C6` chat con simulador | `F2-C2` (modo simulado) | Ninguno | — |
| 9–20 nov | `F3-C1` escenarios del proveedor falso | Flujo del orquestador (`F3-B4`) | Blando | B |
| 7 dic | `F4-C1` agente Eventos | Plantilla Inventario `F4-B4` y revisión de A | **Duro** | B y A |
| 1 dic | `F7-C5` integración real | **H2** | **Duro** | A y B |
| 14 dic | `F8-C1` script de evaluación | `preguntas.json` (`F1-C4` y `F1-A1`) y `/chat` que responda | Duro | C mismo, A y B |
| 21 dic | `F8-T1` corridas reales con OpenAI | **H3** y llave de OpenAI (humano) | **Duro** | Todos y `F1-T2` (cuenta y llave de OpenAI) |
| 4 ene | F9 cierre | **H4** | Duro | C mismo |

**Cuello de botella de C:** `F1-C2` (`dominios.md`) y `F1-C4` (`preguntas.json`), ambos propios, y luego H2 para integrar con el backend real.

## Cadena crítica

Es la secuencia que, si se retrasa, mueve la fecha final:

```mermaid
flowchart LR
  T1[F2-T1 contratos<br/>4 nov] --> A1[F2-A1 bitácora] --> H1
  T1 --> B2[F2-B2 eco] --> H1[H1 · 9 nov]
  H1 --> F3[F3 orquestador<br/>hasta 20 nov]
  F1[F1 dominios.md<br/>antes 9 nov] --> A2[F4-A2 vistas]
  A2 --> A3[F4-A3 RPC]
  F3 --> B4[F4-B4 Inventario]
  A3 --> B4
  B1[F4-B1 validador] --> B4
  B4 --> H2[H2 · 7 dic]
  H2 --> F5[F5] --> F6[F6] --> H3[H3 · 21 dic] --> F8[F8] --> H4[H4 · 8 ene] --> F9[F9]
```

## Dobles que evitan esperar

| Si te bloquea… | Trabaja contra… | Hasta que… |
|---|---|---|
| La RPC y las vistas (A) | Cliente de base falso | Llegue `F4-A3` |
| El backend real (B) | `/chat` simulado (`VITE_ASISTENTE_SIMULADO=true`) | H2 |
| La llave de OpenAI | `LLM_PROVIDER=fake` | `F8-T1` (las pruebas siempre usan `fake`) |
| El agente del otro | Escenarios del proveedor falso | El dominio esté listo |

## Si alguien no está disponible

- C absorbe `F2-A4` (`crear-usuario`) y A el catálogo de esquemas; son las tareas más independientes.
- Las tareas **[núcleo]** de B no se pueden pasar a la IA; solo se pueden reasignar a otra persona.
- Las tareas **[humano]** (`F4-A1`, `F8-T1`, aprobar `dominios.md`) no las puede hacer un agente.

> **Nota de mantenimiento:** las fechas de esta página repiten las del README y las fichas de fase. Si cambian allí, se actualizan aquí. Las fechas por tarea que no están en el diagrama de Gantt del README (por ejemplo `F4-A3` el 23 nov) son estimaciones derivadas del orden de dependencias.

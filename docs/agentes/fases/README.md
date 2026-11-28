# Fases del proyecto

Resumen de las diez fases, quién es responsable de qué, calendario, hitos y la definición de terminado que aplica a toda tarea. Cada fase tiene su archivo con tareas, archivos, pruebas y criterios de aceptación.

## Cómo leer un archivo de fase

Todos siguen la misma estructura:

1. **Ficha:** responsable, carriles que participan, estado, fechas, dependencias e hito.
2. **Objetivo** y **resultado esperado**.
3. **Lecturas obligatorias** antes de empezar.
4. **Tareas** con identificador `F<fase>-<carril><n>`, responsable y entregable. `T` = todo el equipo; **[núcleo]** = la persona responsable debe entenderla y poder defenderla (la IA puede escribirla y debe explicarla); **[humano]** = no la puede hacer un agente (decisiones, permisos de cuentas, datos de la organización).
5. **Pruebas automatizadas** que deben existir y pasar.
6. **Criterios de aceptación**, verificables con comandos o pasos concretos.
7. **Fuera de alcance** de la fase.

Para ejecutar una fase con un agente: `/ejecutar-fase <número> [carril o id de tarea] [modo]` en Claude Code o `$ejecutar-fase ...` en Codex. Ejemplos para empezar en [como-usar-la-skill.md](como-usar-la-skill.md).

## Asignación de personas

| Carril | Persona | Agente de dominio |
|---|---|---|
| A: Datos y seguridad | Rodolfo | Ingresos |
| B: Backend de agentes | Angel | Inventario (plantilla) |
| C: Frontend, producto y evaluación | Cristian | Eventos |
| Dueño del producto | Rodolfo | Línea base, dominios, autorización del piloto, *merge* a `main` |
 
## Resumen

| Fase | Nombre | Responsable principal | Participan | Estado | Fechas | Cierra con |
|---|---|---|---|---|---|---|
| [0](fase-00-entorno-local.md) | Entorno local con Docker y datos sintéticos | Todos | A, B, C | **Hecha** | 26–30 oct | — |
| [1](fase-01-linea-base-y-dominios.md) | Línea base, dominios y preguntas de prueba | C + dueño del producto | A | `preguntas.json` hecho; `dominios.md` en borrador; faltan tareas humanas (27 nov) | 26 oct–20 nov | `dominios.md` y `preguntas.json` aprobados |
| [2](fase-02-esqueleto-backend.md) | Esqueleto: bitácora, `/chat` de eco, chat simulado e infraestructura de pruebas | B | A, C | Hecha con proveedor falso (27 nov); falta spike con OpenAI y revisión | 3–9 nov | **H1** |
| [3](fase-03-comunicacion-orquestador.md) | Agentes de comunicación y orquestador | B | C | Hecha con proveedor falso (27 nov); [núcleo] sin confirmar | 9–20 nov | — |
| [4](fase-04-dominios-validador.md) | Vistas, RPC, validador de SQL y agentes de dominio | A (datos) y B (validador) | Un dominio por persona | Hecha con proveedor falso (27 nov); [núcleo] sin confirmar | 16 nov–21 dic | **H2** (1 dominio, 7 dic) |
| [5](fase-05-analista-y-estados.md) | Analista, verificador de cifras y estados de "no sé" | B | A | Hecha con proveedor falso (27 nov); [núcleo] sin confirmar | 7–18 dic | — |
| [6](fase-06-gobernanza.md) | Gobernanza reforzada y pruebas adversarias | B | A, C | Hecha con proveedor falso (27 nov); falta batería con modelo real | 14–21 dic | **H3** (21 dic) |
| [7](fase-07-frontend-chat.md) | Frontend del chat integrado | C | B | Hecha con proveedor falso (27 nov); evidencia E2E en revisión | 9 nov–11 dic | — |
| [8](fase-08-evaluacion.md) | Evaluación, costos y decisión de configuración | C | A, B | En curso: corrida `fake-rpc` hecha (27 nov); faltan corridas con OpenAI (F8-T1) | 21 dic–8 ene | **H4** |
| [9](fase-09-cierre.md) | Documentación final, pitch y entrega | C | Todos | En curso: guía de usuario y arquitectura (27 nov); faltan tareas humanas | 4–15 ene | PR a `main` |

Las fechas se ajustan a las que fijen los catedráticos para el documento final y el pitch.

**Estado al 27 nov 2026.** Se construyó todo lo que un agente de IA puede hacer sin llave de OpenAI, con `LLM_PROVIDER=fake` y verificado en el compose. Lo que queda abierto, y por qué, está en [../pendientes-humanos.md](../pendientes-humanos.md).

| Hito | Estado al 27 nov 2026 |
|---|---|
| H1 | Cumplido con proveedor falso |
| H2 | Cumplido con proveedor falso (`admin` y `region` ven cifras distintas por la RPC real) |
| H3 | Cumplido salvo la verificación con el modelo real y las tareas humanas |
| H4 | Pendiente de `F8-T1` (corridas con OpenAI) |

## Calendario

```mermaid
gantt
  title Plan en 3 carriles (estado al 2 nov 2026)
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section Hitos
  H1 Eco de extremo a extremo             :milestone, h1, 2026-11-09, 0d
  H2 Primera consulta real (1 dominio)    :milestone, h2, 2026-12-07, 0d
  H3 Flujo completo (3 dominios)          :milestone, h3, 2026-12-21, 0d
  H4 Evaluación y decisión                :milestone, h4, 2027-01-08, 0d
  section Todos
  F0 Entorno Docker y datos sintéticos    :done, f0, 2026-10-26, 5d
  F2 Congelar contratos                   :active, t1, 2026-11-03, 2d
  section A Datos y seguridad
  F2 Corregir crear-usuario               :a0, 2026-11-03, 3d
  F2 Bitácora, permiso y pgTAP            :a1, 2026-11-03, 6d
  F4 Vistas por dominio y RPC             :a2, 2026-11-16, 14d
  F4 Pruebas pgTAP de seguridad           :a3, 2026-11-23, 10d
  F4 Agente Ingresos                      :a4, 2026-12-07, 10d
  F5 Notificación ESCALAR (apoyo)         :a5, 2026-12-07, 7d
  F8 Costos con la bitácora               :a6, 2026-12-21, 10d
  section B Backend de agentes
  F2 Spike Deno y Edge Function de eco    :b1, 2026-11-03, 6d
  F3 Comunicación y orquestador           :b2, 2026-11-09, 12d
  F4 Validador de SQL                     :b3, 2026-11-16, 14d
  F4 Agente Inventario (plantilla)        :b4, 2026-11-30, 7d
  F5 Analista y verificador de cifras     :b5, 2026-12-07, 12d
  F6 Gobernanza reforzada                 :b6, 2026-12-14, 8d
  F8 Endurecimiento y reintentos          :b7, 2026-12-21, 10d
  section C Frontend y evaluación
  F1 Línea base y dominios                :active, c1, 2026-10-26, 12d
  F2 Chat simulado, Vitest, Playwright, CI :c2, 2026-11-03, 6d
  F1 preguntas.json                       :c3, 2026-11-09, 12d
  F7 Chat completo con /chat simulado     :c4, 2026-11-09, 14d
  F4 Agente Eventos                       :c5, 2026-12-07, 10d
  F7 Integración con backend real         :c6, 2026-12-01, 10d
  F8 Script y evaluación completa         :c7, 2026-12-14, 25d
  F9 Documentación, pitch y entrega       :c8, 2027-01-04, 12d
```

## Hitos de integración

Reunión de todo el equipo (1 a 2 horas) con la sesión "explica mi carril". Antes del hito se sincroniza `main` con la rama de integración.

| Hito | Criterio de aceptación |
|---|---|
| H1: Eco de extremo a extremo (9 nov) | En el compose, `admin@sgn.test` escribe en el chat, `chat` responde con el agente de eco y el proveedor falso, y queda una fila en `agentes.agent_execution_log` con `trace_id`, hora y tokens. `sinasistente@sgn.test` no ve la ruta. CI en verde con las cuatro capas de prueba |
| H2: Primera consulta real (7 dic) | Una pregunta de Inventario llega a Postgres por la RPC con el JWT del usuario, respeta RLS (admin y region ven cifras distintas) y el chat muestra respuesta y SQL |
| H3: Flujo completo (21 dic) | Los tres dominios, orquestador, analista, verificador y los estados `FALTA_INFO`, `SIN_DATOS` y `ESCALAR` funcionan de extremo a extremo; todas las pruebas de seguridad pasan |
| H4: Evaluación (8 ene) | `docs/agentes/evaluacion.md` con aciertos, rechazos correctos, tiempo y costo por consulta, decisión D-009 y revisión de D-010 (LangGraph) |

## Dependencias que obligan a esperar

Detalle por persona, orden de ejecución, fases en paralelo y cadena crítica en [bloqueos-y-paralelismo.md](bloqueos-y-paralelismo.md).

- Todo depende del entorno de la Fase 0 (hecho).
- B no ejecuta SQL real hasta que A entregue la RPC y las vistas (Fase 4); mientras, usa un cliente de base falso.
- Los agentes de dominio necesitan `dominios.md` (Fase 1) y las vistas (Fase 4). Se empieza por Inventario.
- El script de evaluación necesita `preguntas.json` y un `/chat` que responda.
- La Fase 7 integra con el backend real solo después de H2.

## Definición de terminado (toda tarea)

- [ ] Rama `<carril>/<id-tarea>-<descripción>` desde `integracion/agentes-ia`; PR hacia esa misma rama.
- [ ] Código en los directorios del carril; sin cambios de firmas existentes.
- [ ] Pruebas automatizadas nuevas o actualizadas, y pasan las capas afectadas.
- [ ] `npm run lint` y `npm run build` en verde (y `deno lint`/`deno check` si toca `supabase/functions/chat/`).
- [ ] Migraciones con marca de tiempo si cambia el esquema; aplicadas con `docker compose up migrate` sin errores.
- [ ] Sin secretos, sin datos reales, sin llamadas a OpenAI en pruebas.
- [ ] Criterios de aceptación de la tarea verificados y anotados en el PR.
- [ ] Entrada en `docs/agentes/uso-ia.md` si hubo asistencia de IA.
- [ ] Casilla de la tarea marcada en el archivo de fase.
- [ ] Revisión de una persona de otro carril.

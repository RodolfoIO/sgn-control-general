# 9. Equipo, ramas y construcción propia

Cómo se reparte el trabajo entre tres personas, qué contratos se congelan, cómo se usan las ramas y cómo se cumple el requisito de construcción propia y declaración del uso de IA.

## Principios de trabajo

- Metodología antes que implementación: primero se entiende y se documenta, después se programa.
- Cambios pequeños: una rama y un PR por tarea, desde `integracion/agentes-ia`.
- No modificar firmas de funciones existentes de SGN Control. El código nuevo va en módulos nuevos (`supabase/functions/chat/`, `src/features/agents/`, `src/queries/agents/`, `src/portal/pages/assistant/`) y se conecta por puntos de extensión existentes (rutas, menú, permisos).
- Todo cambio lleva pruebas automatizadas y criterio de aceptación verificable ([11-estrategia-de-pruebas.md](11-estrategia-de-pruebas.md)).
- Sin credenciales en el repositorio. Sin datos reales fuera del piloto autorizado.
- Todo uso de IA queda en `docs/agentes/uso-ia.md`.

## Carriles

| Carril | Persona | Enfoque | Directorios que posee |
|---|---|---|---|
| **A: Datos y seguridad** | (asignar) | Base de datos, permisos, RLS, RPC, bitácora, datos sintéticos, pruebas pgTAP | `supabase/migrations/`, `supabase/tests/`, `supabase/seed/`, `docker/test/` |
| **B: Backend de agentes** | (asignar) | Edge Function `chat`, agentes, `LLMProvider` y adaptador de OpenAI, validador, gobernanza, pruebas Deno | `supabase/functions/chat/`, `docker/` (salvo `docker/test/`) |
| **C: Frontend, producto y evaluación** | (asignar) | Chat, línea base, dominios, preguntas de prueba, Vitest, Playwright, CI, evaluación, costos y adopción | `src/features/agents/`, `src/queries/agents/`, `src/portal/pages/assistant/`, `e2e/`, `.github/`, `docs/agentes/`, `evaluacion/` |

Los agentes de dominio se reparten uno por persona: **Inventario → B** (primero, define la plantilla), **Ingresos → A**, **Eventos → C**. El detalle por fase está en [../fases/README.md](../fases/README.md).

## Contratos que desbloquean el trabajo paralelo

Se congelan en la primera semana de la Fase 2 (tarea `F2-T1`). Cambiarlos requiere acuerdo de los tres y un PR propio.

| Contrato | Lo definen | Lo consumen | Dónde |
|---|---|---|---|
| Sobre JSON de agentes y forma de `/chat` | B y C | B, C | [03-agentes-y-contrato.md](03-agentes-y-contrato.md), `supabase/functions/chat/contract.ts` |
| Firma de `public.agentes_ejecutar_consulta` y estructura de la bitácora | A y B | A, B | [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md) |
| Formato de `evaluacion/preguntas.json` | C | B, C | [Fase 1](../fases/fase-01-linea-base-y-dominios.md) |
| Formato de escenarios del proveedor falso | B y C | B, C | [05-proveedor-openai.md](05-proveedor-openai.md#proveedor-falso) |
| Volúmenes, semilla y huecos intencionales del seed | A y C | Todos | [../entorno-local.md](../entorno-local.md) |

Con los contratos fijos, cada carril trabaja contra un doble del otro: C usa un `/chat` simulado que devuelve cada estado; B usa el proveedor falso y un cliente de base falso hasta que exista la RPC; A prueba la RPC con SQL escrito a mano.

## Reglas para trabajar en paralelo

- Revisión cruzada obligatoria: A revisa el SQL y la RPC que consume B, B revisa el contrato y el cliente de C, C revisa las migraciones de A.
- Los cambios de esquema salen siempre como migraciones con marca de tiempo, nunca como SQL manual.
- CI en verde en cada PR hacia la rama de integración.
- Sincronización corta dos veces por semana y revisión de costos de la bitácora en cada hito.
- Si una persona no está disponible, C puede absorber la corrección de `crear-usuario` y A el catálogo de esquemas, que son las tareas más independientes.

## Estrategia de ramas

Todo el trabajo vive fuera de `main`. `main` pertenece al dueño del producto, que decide si integra el sistema y hace el *merge*.

```mermaid
gitGraph
  commit id: "main"
  branch integracion/agentes-ia
  checkout integracion/agentes-ia
  commit id: "Fase 0: Docker + seed"
  branch a/F2-A1-bitacora
  commit id: "bitácora"
  checkout integracion/agentes-ia
  merge a/F2-A1-bitacora
  branch b/F2-B1-chat-eco
  commit id: "Edge Function chat"
  checkout integracion/agentes-ia
  merge b/F2-B1-chat-eco
  checkout main
  commit id: "cambios del producto"
  checkout integracion/agentes-ia
  merge main id: "sincronizar main"
  checkout main
  merge integracion/agentes-ia id: "merge del dueño del producto"
```

| Regla | Detalle |
|---|---|
| Rama de integración | `integracion/agentes-ia`, creada desde `main`. Es la base del proyecto y la que se demuestra en el pitch |
| Ramas de trabajo | `<carril>/<id-tarea>-<descripción>`, por ejemplo `a/F4-A2-vistas-inventario` |
| Commits | Conventional Commits con el id de tarea en el cuerpo (`feat(chat): add echo agent` + `Tarea: F2-B1`) y el *trailer* `Co-Authored-By` si hubo asistencia de IA |
| Pull requests | Siempre hacia `integracion/agentes-ia`, nunca hacia `main`. Revisión cruzada obligatoria |
| Sincronización con `main` | Al inicio de cada hito se trae `main` a la rama de integración (`merge`) |
| Migraciones | Marca de tiempo posterior a la última migración de `main`; si `main` agrega migraciones nuevas, renombrar las propias antes de sincronizar |
| Entrega | PR final de `integracion/agentes-ia` hacia `main` con descripción, configuración requerida (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`, permiso `asistente`), migraciones incluidas y evidencia de pruebas. El dueño del producto decide y hace el *merge* |
| Protección | En GitHub, `main` solo acepta *merge* del dueño del producto; la rama de integración exige PR con una revisión y CI en verde |

## Construcción propia y declaración del uso de IA

El programa exige que el proyecto no se resuelva completamente con IA, que su uso se declare y que cada integrante pueda explicar cualquier componente.

1. **Registro de uso de IA** (`docs/agentes/uso-ia.md`): por tarea, qué se generó o asistió con IA (herramienta y fecha), qué se modificó y quién lo revisó. Se anexa al documento final.
2. **Componentes núcleo [núcleo]:** validador de SQL, verificador de cifras, flujo del orquestador y prompts de sistema. La IA puede escribirlos, pero la persona responsable debe entenderlos y poder defenderlos. Antes de cerrar la tarea, el agente expone el diseño, explica el código en detalle (flujo, casos borde, alternativas descartadas, pruebas, preguntas probables del pitch) y comprueba la comprensión con preguntas. La skill `ejecutar-fase` aplica esta regla.
3. **Un agente de dominio por persona**, con la misma plantilla. Así todos conocen el camino completo: prompt, vistas, validador, RPC y bitácora.
4. **Revisión cruzada con explicación:** cada PR describe qué hace y por qué; el revisor es de otro carril y debe poder explicarlo sin el autor.
5. **Sesión "explica mi carril"** en cada hito: cada persona explica su parte y otra la repite con sus palabras.
6. **Ensayo del pitch con preguntas cruzadas** sobre componentes que cada quien no construyó.

## Asistentes de programación

El asistente de programación (Claude Code, Codex u otro) es independiente del proveedor del modelo del producto. Reglas:

- `AGENTS.md` en la raíz resume las reglas del sistema de agentes y apunta a `docs/agentes/README.md`.
- Las fases se ejecutan con la skill `.claude/skills/ejecutar-fase/` (o siguiendo el mismo procedimiento a mano): planear, implementar, probar, validar y reportar.
- Permisos: lectura del repositorio, pruebas, lint y Docker Compose local permitidos; confirmación para escribir fuera del proyecto, comandos de red y cualquier base que no sea la local.
- Nunca conectar el asistente a la base de producción ni pegarle datos reales.

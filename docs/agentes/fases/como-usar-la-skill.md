# Cómo usar la skill `ejecutar-fase`

Guía rápida para empezar a trabajar en tu carril con un asistente de programación. La skill está en `.claude/skills/ejecutar-fase/` y Codex la ve en `.agents/skills/ejecutar-fase/` (enlace simbólico a la misma carpeta): las instrucciones son las mismas en las dos herramientas.

## Invocación

| Herramienta | Cómo se llama | Ejemplo |
|---|---|---|
| Claude Code | `/ejecutar-fase <fase> [carril o tarea] [modo]` | `/ejecutar-fase 2 B plan` |
| Codex (CLI, IDE o app) | `$ejecutar-fase <fase> [carril o tarea] [modo]`, o elegirla en `/skills` | `$ejecutar-fase 2 B plan` |
| A mano | Sigue `.claude/skills/ejecutar-fase/SKILL.md` paso a paso | — |

En Codex la skill solo se activa si la nombras (`allow_implicit_invocation: false` en `agents/openai.yaml`), porque crea ramas, aplica migraciones y levanta Docker. En Claude Code también se activa si pides algo como "trabaja en F2-A1".

Modos: sin modo (planea, implementa, prueba, valida y reporta), `plan` (solo plan, no edita), `validar` (prueba y valida tu rama actual) y `revisar` (revisa una tarea [núcleo] que escribiste tú).

## Antes de la primera vez

```bash
git fetch origin && git switch integracion/agentes-ia && git pull
docker compose up -d --wait      # ver docs/agentes/entorno-local.md
```

1. Lee [README.md](README.md) (resumen de fases y definición de terminado) y el archivo de tu fase.
2. Anota tu nombre en la tabla "Asignación de personas" de [README.md](README.md).
3. No necesitas llave de OpenAI: todo corre con `LLM_PROVIDER=fake`.

## Ejemplos por carril (Fase 2, semana del 3 de noviembre)

### Todos: empezar con un plan

```text
/ejecutar-fase 2 A plan
$ejecutar-fase 2 C plan
```

Lee la fase, comprueba rama, Docker y dependencias, y te muestra una tabla con tus tareas, archivos, pruebas y criterios. No toca nada. Buen primer paso para ver qué te toca.

### Carril A: datos y seguridad

```text
/ejecutar-fase 2 F2-A1
```

Crea la rama `a/F2-A1-bitacora`, escribe la migración del esquema `agentes` y la bitácora, la aplica con `docker compose up migrate`, añade pruebas pgTAP y valida. Sigue con `F2-A2` (permiso `asistente`), `F2-A3` (ejecutor de pgTAP) y `F2-A4` (corregir `crear-usuario`), una tarea por invocación.

### Carril B: backend de agentes

```text
/ejecutar-fase 2 F2-B2
$ejecutar-fase 2 F2-B3
```

Edge Function `chat` con el agente de eco, `LLMProvider`, proveedor falso y pruebas Deno. Para el spike `F2-B1` la skill te pedirá permiso antes de hacer una llamada real a OpenAI con tu llave en `.env.docker`; si no tienes llave, documenta solo la parte de Deno y del parser SQL.

### Carril C: frontend, producto y evaluación

```text
/ejecutar-fase 2 F2-C1
/ejecutar-fase 2 F2-C4
```

Página del asistente con su ruta protegida y modo simulado; después Playwright (sesiones de los cuatro usuarios de prueba, casos de la Fase 2) y el workflow de CI.

## Otros usos frecuentes

| Situación | Qué escribir | Qué pasa |
|---|---|---|
| Terminaste a mano y quieres validar antes del PR | `/ejecutar-fase 2 B validar` | Corre las pruebas afectadas, lint, build, la lista de seguridad y una revisión independiente sobre tu rama; reporta sin implementar nada nuevo |
| Tarea [núcleo]: quieres pruebas antes de escribir tu código | `/ejecutar-fase 4 F4-B1` | Escribe la batería de pruebas del validador de SQL y una interfaz vacía; **no** implementa el validador y te deja la tarea a ti |
| Tarea [núcleo]: ya escribiste tu implementación | `/ejecutar-fase 4 F4-B1 revisar` | Corre las pruebas, revisa tu código y propone casos faltantes, sin reescribirlo |
| Tarea [humano] de la Fase 1 | `/ejecutar-fase 1 F1-C3` | Ayuda con lo que sí se puede automatizar (formato y esquema de `preguntas.json`) y lista lo que debe hacer una persona |
| Ver el avance de toda una fase | `/ejecutar-fase 4 plan` | Resume tareas hechas y pendientes por carril y qué dependencias faltan |
| Abrir el PR al terminar | Al final: "abre el PR" | `gh pr create --base integracion/agentes-ia` con la plantilla; nunca hacia `main` |

## Qué esperar al final

Un reporte con tareas, commits, resultados por capa de prueba, hallazgos de la revisión, criterios cumplidos con evidencia y lo que te queda a ti. Antes de abrir el PR:

1. Completa en [../uso-ia.md](../uso-ia.md) las columnas "Qué se modificó a mano" y "Revisó".
2. Asegúrate de poder explicar cada cambio sin el asistente: es requisito del curso y te lo van a preguntar en "explica mi carril".
3. Pide la revisión a alguien de otro carril.

## Problemas comunes

| Problema | Solución |
|---|---|
| Codex no muestra la skill | Reinicia Codex. En Windows, el enlace simbólico requiere `git config core.symlinks true` y modo desarrollador; si no, copia `.claude/skills/ejecutar-fase` a `.agents/skills/ejecutar-fase` en tu máquina, sin hacer commit de la copia |
| "Estás en `main`" | `git switch integracion/agentes-ia` |
| Faltan dependencias de la fase | La skill te ofrece trabajar contra dobles (cliente falso, `/chat` simulado) o esperar |
| Faltan los scripts `test:*` | Aún no se hace la infraestructura de pruebas de la Fase 2 (`F2-A3`, `F2-B3`, `F2-C3`, `F2-C4`) |
| Las pruebas E2E llaman a OpenAI | Revisa que `.env.docker` no tenga `LLM_PROVIDER=openai` |

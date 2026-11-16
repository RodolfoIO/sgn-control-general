---
name: ejecutar-fase
description: Ejecuta una fase o tarea del plan del asistente multiagente de SGN Control (docs/agentes/fases) - planea, implementa, escribe y corre pruebas automatizadas (Deno, Vitest, pgTAP, Playwright), valida el código y reporta. Úsala cuando pidan "ejecuta la fase N", "trabaja en F4-B2", "avanza mi carril", "valida mi rama" o "revisa mi implementación". No la uses para cambios ajenos al asistente multiagente.
---

# Ejecutar una fase del asistente multiagente

Procedimiento para llevar una fase de `docs/agentes/fases/` de "por hacer" a "terminado y verificado". Funciona igual en Claude Code (`/ejecutar-fase ...`), en Codex (`$ejecutar-fase ...`) o seguido a mano por una persona. Ejemplos de uso en `docs/agentes/fases/como-usar-la-skill.md`.

## Argumentos

Lo que la persona escribió después del nombre de la skill: `<fase 0-9> [carril A|B|C | tarea F<n>-<carril><n>] [modo]`. Si falta la fase, pregunta. Si no hay carril ni tarea, pregunta cuál carril ejecuta quien invoca la skill.

| Modo | Qué hace |
|---|---|
| (ninguno) | Pasos 1 a 7 completos |
| `plan` | Pasos 1 a 3: orienta, comprueba y presenta el plan; no edita ni crea ramas |
| `validar` | Pasos 1, 5, 6 y 7 sobre la rama actual: corre pruebas, valida y reporta, sin implementar tareas nuevas |
| `revisar` | Para tareas [núcleo] ya escritas por una persona: pasos 1, 5 y 6 sobre la rama actual; reporta hallazgos y casos de prueba faltantes, sin reescribir su implementación |

## Reglas que no se rompen

1. **Nunca** trabajar, hacer commit, *push* ni PR sobre `main`. Las ramas salen de `integracion/agentes-ia` y los PR van hacia ella.
2. **Nunca** usar datos reales, conectarse al proyecto de Supabase en la nube ni leer `.env` / `.env.local`. Solo el compose local con datos sintéticos.
3. **Nunca** llamar a OpenAI en pruebas automáticas: `LLM_PROVIDER=fake`. Una llamada real solo si la tarea lo pide (spike, ajuste manual de prompts, Fase 8) **y** la persona lo autoriza en esta sesión.
4. **Tareas [núcleo]** (validador de SQL, verificador de cifras, flujo del orquestador, prompts de sistema): se pueden implementar con IA, pero la persona debe entenderlas. Antes de escribir, expón el diseño en 5 a 10 líneas. Después de escribir, explica el código con detalle (recorrido por función, casos borde, alternativas descartadas, cómo se prueba, preguntas probables del pitch) y haz 3 preguntas de comprensión. La tarea no se da por terminada hasta que la persona confirme que la entiende. Regístrala en `uso-ia.md` como `generación`.
5. **Tareas [humano]**: no se ejecutan; se listan como pendientes con lo que la persona debe hacer.
6. No modificar firmas existentes de SGN Control ni contratos congelados (`supabase/functions/chat/contract.ts`, firma de la RPC, bitácora, `preguntas.json`, escenarios). Si la tarea lo exige, parar y proponer el cambio.
7. Sin secretos en archivos versionados; `OPENAI_API_KEY` solo en `.env.docker` (ignorado) o *secrets* de Supabase.
8. Cambios de esquema solo como migración nueva con marca de tiempo; nunca editar una migración ya integrada.

## Paso 1: Orientarse

Lee, en este orden, y no empieces a editar antes de terminar:

1. `docs/agentes/README.md` (mapa y convenciones).
2. `docs/agentes/fases/README.md` (dependencias, hitos y definición de terminado).
3. `docs/agentes/fases/fase-<NN>-*.md` de la fase pedida.
4. Cada documento de "Lecturas obligatorias" de esa fase y `docs/agentes/decisiones.md`.
5. `AGENTS.md` (convenciones del repositorio).

Luego revisa el estado:

```bash
git status --short && git branch --show-current
git log --oneline -5 integracion/agentes-ia
docker compose ps
grep -E '"(test|test:functions|test:db|test:e2e|test:all)"' package.json
```

## Paso 2: Comprobaciones previas (parar si alguna falla)

| Comprobación | Si falla |
|---|---|
| Rama actual distinta de `main` | Parar. No continuar en `main` |
| Árbol de trabajo limpio (o los cambios son de esta misma tarea) | Preguntar qué hacer con los cambios; no descartarlos |
| Fases y tareas de las que depende están marcadas como hechas | Informar qué falta y preguntar si se trabaja contra dobles (cliente falso, `/chat` simulado) |
| Compose levantado (`docker compose up -d --wait`) | Levantarlo; si falla, ver `docs/agentes/entorno-local.md` → Problemas frecuentes |
| Scripts de prueba existen (desde la Fase 2) | Si la fase es ≥ 3 y faltan, ejecutar primero las tareas de infraestructura de la Fase 2 (`F2-A3`, `F2-B3`, `F2-C3`, `F2-C4`) o pedir que se haga |

## Paso 3: Planear y confirmar

Construye una tabla con las tareas seleccionadas (sin marcar en el archivo de fase y del carril o id pedido):

| Tarea | Tipo (normal / [núcleo] / [humano]) | Qué harás | Archivos | Pruebas que añadirás | Criterio de aceptación que cubre |

Muestra el plan y pide confirmación antes de editar (en modo `plan`, termina aquí). Si la herramienta tiene modo plan o de solo lectura, úsalo para este paso. Propón el nombre de rama `<carril en minúscula>/<id-tarea>-<descripción-corta>`.

Tras la confirmación:

```bash
git switch integracion/agentes-ia && git switch -c <rama>
```

## Paso 4: Implementar (por tarea, en orden)

1. **Prueba primero** cuando la tarea tenga criterio verificable: escribe la prueba que falla, luego el código.
2. Sigue `AGENTS.md`: TypeScript, 2 espacios, alias `@/`, TanStack Query para estado remoto, Zod para validación, `PascalCase` en componentes.
3. Coloca el código en los directorios del carril (`docs/agentes/arquitectura/09-equipo-y-ramas.md`).
4. Migraciones: nombre `supabase/migrations/$(date -u +%Y%m%d%H%M%S)_<descripcion>.sql`; aplica con `docker compose up migrate` y revisa `docker compose logs migrate`. Si cambia el generador del seed: `npm run seed:generate` y `docker compose down -v && docker compose up -d --wait` (avisa antes: borra la base local).
5. Edge Function: `supabase/functions/chat/`; los agentes dependen de `LLMProvider`, nunca del SDK de OpenAI directo; cada ejecución escribe en la bitácora.
6. Frontend: componentes nuevos en `src/features/agents/` y `src/portal/pages/assistant/`; solo se tocan la ruta y el menú existentes.
7. Un commit por tarea (o por paso coherente) con Conventional Commits y cuerpo `Tarea: <id>`.

## Paso 5: Pruebas automatizadas

Detalle de herramientas, comandos y patrones en [pruebas.md](pruebas.md). Mínimo por tipo de cambio:

| Si cambiaste... | Corre |
|---|---|
| `supabase/migrations/`, `supabase/tests/`, seed | `npm run test:db` |
| `supabase/functions/chat/` | `npm run test:functions`, `deno lint`, `deno check` |
| `src/` | `npm run test` |
| Cualquier flujo visible o de permisos | `npm run test:e2e` (compose arriba, `LLM_PROVIDER=fake`) |
| Antes de cerrar | `npm run test:all` |

Si una prueba falla: diagnostica, corrige y repite. Tras 3 intentos sin éxito en la misma falla, para y reporta con la salida exacta. No desactives, saltes (`.skip`, `test.fixme`) ni debilites pruebas para que pasen.

## Paso 6: Validación de código

Sigue [validacion.md](validacion.md) completo:

1. Calidad estática: `npm run lint`, `npm run build`, `deno lint` y `deno check` si aplica.
2. Lista de seguridad y reglas del proyecto (secretos, datos, `main`, firmas, contratos, RLS, `VITE_*`).
3. Criterios de aceptación de la fase, uno por uno, con evidencia (comando y salida, consulta SQL o captura de Playwright).
4. **Revisión independiente**: con contexto limpio, sobre `git diff integracion/agentes-ia...HEAD`, con la lista de [validacion.md](validacion.md#revisión-independiente). En Claude Code, un subagente o la skill `code-review`; en Codex, `/review` o una sesión nueva con el encargo de revisión. Corrige los hallazgos confirmados y vuelve a correr las pruebas.

## Paso 7: Cerrar

1. Marca las casillas de las tareas y criterios terminados en el archivo de fase. No marques lo que no verificaste.
2. Añade una fila a `docs/agentes/uso-ia.md` por tarea (herramienta y modelo, tipo de uso, archivos; "Qué se modificó a mano" y "Revisó" los completa la persona).
3. Si tomaste una decisión de diseño, regístrala en `docs/agentes/decisiones.md`.
4. Commit final con el *trailer* `Co-Authored-By` que corresponda.
5. **No** hagas *push* ni abras PR salvo que la persona lo pida. Si lo pide: `gh pr create --base integracion/agentes-ia`, con la plantilla de [reporte.md](reporte.md#descripción-del-pr).
6. Entrega el reporte final con la plantilla de [reporte.md](reporte.md).

## Cuándo parar y preguntar

- La tarea requiere cambiar un contrato congelado, una firma existente o una política RLS fuera del esquema `agentes`.
- La tarea es [humano] (decisiones, cuentas, datos de la organización).
- Hace falta una llave, datos reales, acceso a la nube o gasto en OpenAI.
- Una dependencia no está lista y no hay doble acordado.
- Las pruebas siguen fallando tras 3 intentos.

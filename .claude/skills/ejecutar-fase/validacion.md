# Validación de código

Lista que se recorre completa antes de dar una tarea por terminada. Cada punto se marca con evidencia (comando y resultado) en el reporte.

## 1. Calidad estática

```bash
npm run lint
npm run build
# si se tocó supabase/functions/chat/
deno lint supabase/functions/chat
deno check supabase/functions/chat/index.ts
```

Resolver errores, no suprimirlos (`eslint-disable`, `@ts-ignore`, `any` nuevos requieren justificación escrita en el PR).

## 2. Seguridad y reglas del proyecto

```bash
BASE=integracion/agentes-ia
git diff --name-only $BASE...HEAD
# secretos o llaves
git diff $BASE...HEAD | grep -nEi 'sk-[a-z0-9_-]{20,}|OPENAI_API_KEY *= *[^ ]|service_role|eyJhbGci' || echo "sin coincidencias"
# llaves expuestas al navegador
git diff $BASE...HEAD -- src | grep -nE 'VITE_.*(KEY|SECRET|TOKEN)' || echo "sin coincidencias"
# migraciones ya integradas modificadas
git diff --name-status $BASE...HEAD -- supabase/migrations | grep -v '^A' || echo "solo migraciones nuevas"
```

Revisar a mano:

- [ ] Nada de `main`: rama de trabajo correcta, sin *push* no pedido.
- [ ] Coincidencias de `eyJhbGci` solo en `docker/local.env` (llaves locales) y nunca nuevas.
- [ ] Sin datos reales ni archivos de la base en la nube; sin lectura de `.env`.
- [ ] Sin cambios de firmas existentes; solo ruta y menú tocados fuera de los módulos nuevos.
- [ ] Contratos congelados intactos (o cambio acordado en un PR propio).
- [ ] Agentes dependen de `LLMProvider`; ningún import de `openai` fuera de `providers/openai.ts`.
- [ ] Llamadas a OpenAI con `store: false` y modelos desde `config.ts`.
- [ ] SQL del agente solo pasa por validador + RPC; ninguna consulta construida concatenando texto del usuario en otra parte.
- [ ] Funciones `SECURITY DEFINER` con `search_path` fijo y `grant execute` mínimo.
- [ ] Vistas `agentes.*` con `security_invoker = true` y sin columnas de `rrhh.*`.
- [ ] Bitácora: una fila por ejecución, entrada enmascarada, sin la llave ni el JWT.
- [ ] Tareas [núcleo]: se explicó la implementación a la persona, respondió las preguntas de comprensión y quedó registrada en `uso-ia.md`.

## 3. Pruebas

- [ ] `npm run test:all` en verde (o las capas afectadas si la infraestructura completa aún no existe, indicando cuáles faltan).
- [ ] Pruebas nuevas cubren cada criterio de aceptación verificable de la tarea.
- [ ] Ninguna prueba saltada, debilitada o dependiente de tiempos fijos.

## 4. Criterios de aceptación

Copia los criterios de la tarea o fase y, para cada uno, anota: cumplido / no cumplido / no verificable por el agente (y quién debe verificarlo), con la evidencia.

## Revisión independiente

Con contexto limpio: en Claude Code, un subagente (`general-purpose`) o la skill `code-review`; en Codex, `/review` o una sesión nueva. Encargo:

> Revisa `git diff integracion/agentes-ia...HEAD` del repositorio SGN Control. Contexto: `docs/agentes/README.md`, la fase `docs/agentes/fases/fase-<NN>-*.md` y `docs/agentes/arquitectura/04-gobernanza-y-seguridad.md`. Busca: errores de lógica; SQL o permisos que permitan escribir o leer fuera del dominio o saltarse RLS; secretos; datos reales; llamadas a OpenAI en pruebas; cambios de firmas o contratos congelados; pruebas que no verifican lo que dicen; incumplimientos de `AGENTS.md`. Devuelve hallazgos con archivo, línea, escenario de falla y severidad. No edites archivos.

Evalúa cada hallazgo: corrige los confirmados, explica los descartados en el reporte y vuelve a correr las pruebas afectadas.

# Registro de uso de IA

Requisito 6 del curso: declarar qué se generó o asistió con IA, qué se modificó y quién lo revisó. Una fila por tarea o PR. Se anexa al documento final. Las tareas **[núcleo]** pueden ser de cualquier tipo, incluida `generación`, pero la persona responsable debe haber recibido la explicación del código y confirmado que lo entiende (anótalo en "Qué se modificó a mano" o en el PR).

Tipos de uso: `generación` (la IA escribió la primera versión), `asistencia` (sugerencias sobre código propio), `pruebas` (la IA propuso o escribió pruebas), `revisión` (la IA revisó código escrito por una persona), `documentación`.

| Fecha | Tarea / PR | Componente o archivos | Herramienta y modelo | Tipo de uso | Qué se modificó a mano | Autor | Revisó |
|---|---|---|---|---|---|---|---|
| 2026-10-28 | — | `propuesta-arquitectura-sgn-control.md`, `docs/agentes/arquitecturas.html` | Claude Code (Claude Opus 5.5) | documentación | (completar) | Manuel Miranda | (completar) |
| 2026-10-30 | Fase 0 | `docker-compose.yml`, `docker/`, `supabase/seed/`, `docs/agentes/entorno-local.md` | Claude Code (Claude Opus 5.5) | generación | (completar) | Manuel Miranda | (completar) |
| 2026-11-02 | — | Validación y división de la propuesta en `docs/agentes/`, cambio a OpenAI, skill `ejecutar-fase` | Claude Code (Claude Opus 5.5) | documentación | (completar) | Manuel Miranda | (completar) |
| 2026-11-15 | `F2-A1` | `supabase/migrations/20261115100000_add_agent_execution_log.sql`, `supabase/tests/agent_security.test.sql` | Codex (GPT-5) | generación, pruebas | (completar por Rodolfo) | Rodolfo | (pendiente) |
| 2026-11-15 | `F2-A2` | `supabase/migrations/20261115101000_add_assistant_page_permission.sql`, `supabase/seed/generate.mjs`, `supabase/seed.sql` | Codex (GPT-5) | generación, pruebas | (completar por Rodolfo) | Rodolfo | (pendiente) |
| 2026-11-15 | `F2-A3` | `docker/test/pgtap.sh`, `supabase/tests/agent_security.test.sql`, `package.json` | Codex (GPT-5) | generación, pruebas | (completar por Rodolfo) | Rodolfo | (pendiente) |
| 2026-11-15 | `F2-A4` | `supabase/functions/crear-usuario/`, `docker/test/crear-usuario.sh`, `package.json`, `supabase/config.toml` | Codex (GPT-5) | generación, pruebas | (completar por Rodolfo) | Rodolfo | (pendiente) |
| 2026-11-15 | `F6-A1` | `supabase/seed/generate.mjs`, `supabase/seed.sql`, `supabase/tests/seed_governance.test.sql`, `docker/test/pgtap.sh` | Codex (GPT-5) | generación, pruebas | (completar por Rodolfo) | Rodolfo | (pendiente) |
| 2026-11-15 | `F4-A1` | `docs/agentes/decisiones.md`, `docs/agentes/arquitectura/04-gobernanza-y-seguridad.md` | Codex (GPT-5) | documentación | Decisión de D-007 tomada por Rodolfo; Codex solo la registró y propagó | Rodolfo | (pendiente) |
| 2026-11-15 | `F2-T1` | `supabase/functions/chat/contract.ts`, `flujo/types.ts`, `flujo/combinar.ts`, pruebas Deno | Codex (GPT-5) | generación, pruebas | (completar por los tres carriles durante la revisión) | Rodolfo | (pendiente) |

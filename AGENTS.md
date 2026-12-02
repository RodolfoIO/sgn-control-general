# Repository Guidelines

## Commands
- `npm install` - install locked dependencies.
- `npm run dev` - Vite dev server.
- `npm run build` - `tsc -b && vite build` (the only full typecheck); run before opening a change.
- `npm run lint` - full-repo ESLint (ignores `dist`, `.claude`, `supabase/functions`, `docker/functions`, test artifacts). Legacy code still has pre-existing errors, so CI runs this with `continue-on-error`; do not assume unrelated failures are yours.
- `npm run lint:agentes` - gated ESLint for assistant code (`src/features/agents`, assistant pages/queries/api, `src/test`, `e2e`, `evaluacion`, Playwright/Vitest configs). Keep it green.
- `npm run test` - Vitest on `src/**/*.test.{ts,tsx}` and `evaluacion/**/*.test.ts`; setup `src/test/setup.ts`; forces fake assistant and zero latency, so it never calls a model.
- `npm run test:functions` - Deno tests for `supabase/functions/chat`.
- `npm run test:db` - pgTAP via `sh docker/test/pgtap.sh`; needs the local Docker DB. On Windows run it from Git Bash/WSL (POSIX `sh`).
- `npm run test:crear-usuario` - POSIX shell smoke test for the `crear-usuario` Edge Function against the running compose.
- `npm run test:e2e` - Playwright Chromium against `http://localhost:5173`; first run needs `docker compose up -d --wait` (with `LLM_PROVIDER=fake`) and `npx playwright install chromium`.
- `npm run test:demo` / `npm run test:evidencias` - slow recorded walkthroughs; `test:evidencias` writes under `docs/agentes/evidencias/`. Neither is part of `test:e2e`.
- `npm run test:all` - gated lint + build + Vitest + Deno + pgTAP + Playwright. It excludes `eval`, `test:demo`, and `test:evidencias`.
- `npm run eval -- --config fake` - manual evaluation against the local compose; real-provider/data runs follow `docs/agentes/pruebas-reales.md`.
- `docker compose up -d --wait` - full local stack (Postgres/Auth/PostgREST/Edge/gateway/Vite) with synthetic seed at `http://localhost:5173` and API at `http://localhost:8000`; `down -v` resets the DB. It reads `docker/local.env` + optional `.env.docker`, never `.env`/`.env.local`. See `docs/agentes/entorno-local.md`.
- `npm run seed:generate` - regenerate the committed `supabase/seed.sql` from `supabase/seed/generate.mjs`; commit the result.

## Architecture
- React 19 + TypeScript + Vite. Entry: `src/main.tsx` -> `src/SGNControlApp.tsx`; routes/guards in `src/app.router.tsx` (`createHashRouter`, so URLs are `/#/home/...`). Alias `@/*` -> `src/*`.
- Layers: `src/api/` remote access by domain; `src/queries/` TanStack Query hooks/cache keys; `src/store/` Zustand shared state; `src/hooks/` shared hooks; `src/interfaces/` + `src/mappers/` + `src/helpers/` for types, mapping, and calculations.
- UI: shared components in `src/components/` (shadcn/ui under `components/ui/`); reusable domain logic in `src/features/<feature>/`; route pages in `src/portal/pages/<domain>/`; auth/public in `src/auth/`, `src/publicPage/`.
- Supabase reads mostly use public `vw_*` views and RPCs. Some legacy modules call `.schema("rrhh" | "visitas" | "autorizacion")` directly even though `config.toml`/compose expose only `public,graphql_public,ingresos,eventos`; prefer views/RPCs and verify those flows locally. `agentes` must never be exposed.
- `supabase/migrations/` is authoritative for schema/RPC/RLS/permission changes; `supabase/manual/` is one-off operational SQL/scripts, not migrations; root `schema.sql` is a partial legacy snapshot.
- Edge Functions live in `supabase/functions/`: `chat`, `crear-usuario`, `enviar-vale-inventario`. `chat` sets `verify_jwt = false` only for CORS preflight; its handler still validates the JWT and the `asistente` permission.
- Local Docker is the default dev/test target. External `VITE_*` APIs are blanked in the Docker web service.

## Multi-agent assistant (`docs/agentes/`)
- Read `docs/agentes/README.md` before assistant work; architecture in `docs/agentes/arquitectura/`, phases in `docs/agentes/fases/`, decisions in `docs/agentes/decisiones.md`. Use the `ejecutar-fase` skill for phase/task execution.
- Branch from `integracion/agentes-ia` as `<lane>/<task-id>-<slug>`; PRs target `integracion/agentes-ia`. Never commit/push/PR to `main` for assistant work.
- Assistant runs in `supabase/functions/chat`; `LLM_PROVIDER` selects `fake | deepseek | openai` and defaults to `fake`. The real-provider path targets DeepSeek (adapter added; manual key test pending). Agents depend on the `LLMProvider` interface, never a provider SDK directly.
- Automated tests/eval/CI must use `LLM_PROVIDER=fake` and must not call a real model. Real-data/provider checks are manual and documented in `docs/agentes/pruebas-reales.md`.
- Generated SQL goes through the SQL validator and `public.agentes_ejecutar_consulta` with the caller's JWT; RLS remains authoritative. Every execution logs to `agentes.agent_execution_log`. On missing/insufficient data return `FALTA_INFO`, `SIN_DATOS`, or `ESCALAR`; never invent figures.
- Bitácora UI is read-only for `heroe`/`admin` at `home/bitacora-asistente` via `public.agentes_bitacora_consultas` / `public.agentes_bitacora_detalle`.
- AI may write any task, including `[núcleo]`; `[núcleo]` requires design-first, detailed explanation, and understanding check before done. `[humano]` tasks are not for agents. Log AI assistance in `docs/agentes/uso-ia.md`.

## Conventions & Gotchas
- TypeScript, 2 spaces, semicolons, trailing commas; `PascalCase` components/pages, `camelCase` functions/hooks, lowercase dotted type filenames (e.g. `ticket.response.ts`).
- Prefer `@/` imports. Keep API response types separate from app-domain interfaces and map at the boundary (`src/mappers/` or `src/features/<feature>/`).
- Use TanStack Query for remote server state, Zustand only for shared client state, and Zod where a domain already has schemas.
- New portal page: add the route in `src/app.router.tsx`, the menu item in `src/components/AdminSideBar.tsx`, and a key in `src/constants/pagePermissions.ts`. The key's value is the exact Spanish DB page label and needs a permission migration. `PermissionRoute` only checks view; pages check create/edit/delete with `useGetPermissionsByPage`.
- `heroe` bypasses all permission checks; `admin` has hard-coded exceptions in `src/hooks/usePermissions.ts`; `canCreate` is true when any of ver/editar/eliminar is granted. Treat these as intentional unless the task is an authorization change.
- For Supabase behavior changes: add a timestamped migration, keep Edge Function runtime code in its folder, and check frontend guards plus DB RLS/authorization together. New tables need explicit grants/views because automatic Data API exposure is disabled.
- React Compiler is enabled in `vite.config.ts`; dev/build are slower, and `react-hooks/incompatible-library` warnings for TanStack Table/React Hook Form are expected.

## Security
- Browser code uses `import.meta.env.VITE_*` only. Never commit secrets/tokens/`.env*`.
- Server-only secrets: `DEEPSEEK_API_KEY`/`OPENAI_API_KEY`, `GOOGLE_APPS_SCRIPT_API_KEY`, and the Supabase service-role key. Keep them in `.env.docker` or Supabase secrets, never in `VITE_*` or git.
- `chat` requires an explicit `ALLOWED_ORIGIN` (never `*`) and validates JWT + `asistente` itself; do not remove that validation when changing `verify_jwt`.

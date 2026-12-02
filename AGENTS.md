# Repository Guidelines

## Commands
- `npm install` - install locked dependencies.
- `npm run dev` - Vite dev server.
- `npm run build` - `tsc -b && vite build`; run before opening changes.
- `npm run lint` - ESLint for repo TS/React (ignores `dist`, `.claude`, `supabase/functions`, `docker/functions`, test artifacts).
- `npm run lint:agentes` - ESLint scoped to assistant code (`src/features/agents`, assistant pages/queries/api, `src/test`, `e2e`, `evaluacion`, Playwright/Vitest config).
- `npm run test` - Vitest (`jsdom`, `src/**/*.test.{ts,tsx}`, `evaluacion/**/*.test.ts`; setup: `src/test/setup.ts`; env forces `VITE_ASISTENTE_SIMULADO=true`, `VITE_ASISTENTE_LATENCIA_MS=0`).
- `npm run test:functions` - Deno tests for `supabase/functions/chat` (`deno test --config supabase/functions/chat/deno.json --allow-env --allow-read`).
- `npm run test:db` - pgTAP via `docker/test/pgtap.sh`; requires local Docker DB running.
- `npm run test:e2e` - Playwright Chromium project; requires `docker compose up -d --wait` with `LLM_PROVIDER=fake`. Projects: `setup`, `chromium`, `demo` (`npm run test:demo`), `evidencias` (`npm run test:evidencias`).
- `npm run test:all` - `lint:agentes && build && test && test:functions && test:db && test:e2e`.
- `docker compose up -d --wait` - full local stack (Postgres/Auth/PostgREST/Edge/gateway/Vite) with synthetic seed at `http://localhost:5173`, API at `http://localhost:8000`. `docker compose down -v` resets local DB. See `docs/agentes/entorno-local.md`.
- `npm run seed:generate` - regenerates fixed `supabase/seed.sql` from `supabase/seed/generate.mjs`; commit the result.

## Architecture
- React 19 + TypeScript + Vite app. Entry: `src/main.tsx` -> `src/SGNControlApp.tsx`; routes/guards in `src/app.router.tsx` (hash router). Path alias: `@/*` -> `src/*`.
- Layers: `src/api/` remote access by domain; `src/queries/` TanStack Query hooks/cache keys; `src/store/` Zustand shared client state; `src/hooks/` shared hooks; `src/interfaces/`, `src/mappers/`, `src/helpers/` for domain types, API-to-domain mapping, and calculations.
- UI placement: shared UI in `src/components/`; reusable domain logic in `src/features/<feature>/`; route pages in `src/portal/pages/<domain>/`; auth/public in `src/auth/`, `src/publicPage/`.
- Supabase: `supabase/migrations/` timestamped schema/RPC/RLS/permission changes; `supabase/functions/` Deno Edge Functions (`chat`, `crear-usuario`, `enviar-vale-inventario`); `supabase/manual/` operational SQL (not migrations). `supabase/config.toml` exposes schemas `public,graphql_public,ingresos,eventos`; `agentes` must not be exposed.
- Local Docker stack is the default dev/test target; it reads `docker/local.env` and optional `.env.docker`, not `.env`/`.env.local`. External `VITE_*` APIs are blanked in Docker web.

## Multi-agent assistant (`docs/agentes/`)
- Read `docs/agentes/README.md` before assistant work; architecture in `docs/agentes/arquitectura/`, phases in `docs/agentes/fases/`, decisions in `docs/agentes/decisiones.md`. Use `ejecutar-fase` skill for phase/task execution.
- Branch from `integracion/agentes-ia` as `<lane>/<task-id>-<slug>`; PRs target `integracion/agentes-ia`. Never commit/push/PR to `main`.
- Assistant runs in `supabase/functions/chat`; agents depend on `LLMProvider`, never OpenAI SDK directly. Automated tests/eval/CI use `LLM_PROVIDER=fake`; never call OpenAI from tests/CI.
- Generated SQL goes through SQL validator and `public.agentes_ejecutar_consulta` with caller JWT; RLS remains authoritative. Every agent execution logs to `agentes.agent_execution_log`. On missing data return `FALTA_INFO`, `SIN_DATOS`, or `ESCALAR`; never invent figures.
- Bitácora UI is read-only for `heroe`/`admin` at `home/bitacora-asistente` via `public.agentes_bitacora_consultas` / `public.agentes_bitacora_detalle`.
- AI may write any task, including `[núcleo]`; `[núcleo]` requires design-first, detailed explanation, and understanding check before done. `[humano]` tasks are not for agents. Log AI assistance in `docs/agentes/uso-ia.md`.

## Conventions & Gotchas
- TypeScript, 2 spaces, semicolons, trailing commas; `PascalCase` components/pages, `camelCase` functions/hooks, lowercase dotted type filenames (e.g. `ticket.response.ts`).
- Prefer `@/` imports. Keep API response types separate from app-domain interfaces; map at boundaries.
- Use TanStack Query for remote server state, Zustand only for shared client state; keep Zod validation where domains already use it.
- For Supabase behavior changes: add timestamped migration for durable schema/RPC/policy/permission changes; keep Edge Function runtime code in its function folder; check frontend permission guards and DB authorization/RLS together.
- ESLint uses JS/TS/React Hooks/React Refresh recommended rules; do not suppress without documented reason. Resolve lint/build failures before PR.

## Security
- Browser code uses `import.meta.env.VITE_*` only. Never commit secrets/tokens/`.env` files. `OPENAI_API_KEY` only in `.env.docker` or Supabase secrets, never in `VITE_*` or git.
- Treat Supabase service-role secrets as server-only (Edge Function environment). Develop assistant features only against local Docker with synthetic data.

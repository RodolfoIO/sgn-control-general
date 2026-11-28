# Repository Guidelines

## Project Structure & Module Organization

This is a React 19 + TypeScript dashboard built with Vite and Supabase. Application startup is in `src/main.tsx`; `src/SGNControlApp.tsx` composes providers and `src/app.router.tsx` defines routes and permission guards. Keep domain code close to its layer:

- `src/api/` contains remote-data access, organized by domains such as `auth/`, `directory/`, `events/`, `inventory/`, `personal/`, and `travels/`; top-level API modules cover admissions, budget, expenses, facilities, requisitions, scheduled works, and other shared endpoints.
- `src/queries/` wraps remote calls in TanStack Query hooks, with domain subfolders for admissions, auth, directory, events, inventory, personal, and travels. Keep query keys and cache invalidation with the relevant domain hooks.
- `src/store/` contains Zustand state; `src/hooks/` contains shared client hooks such as permission and facility access helpers.
- `src/components/` holds shared UI. Reusable domain logic belongs in `src/features/<feature>/`; route pages and their local components belong under `src/portal/pages/<domain>/`. Authentication and public routes live in `src/auth/` and `src/publicPage/`.
- Current portal domains include budget, directory, events, facility admissions, infrastructure works, inventory, manuals and schedules, personal records, results, tickets, and travel planning/reports.
- `src/interfaces/`, `src/mappers/`, and `src/helpers/` define API/domain types, response transformations, and reusable calculations. Keep API response types distinct from app-domain interfaces and map external data at the boundary.
- `supabase/migrations/` contains timestamped database changes, including schema, RPC, RLS, and permission updates. `supabase/functions/` contains Deno Edge Functions for user creation and inventory-voucher email delivery. `supabase/manual/` holds operational SQL scripts; distinguish these from migrations. Static assets are in `public/` and `src/assets/`.

### Current domain implementation notes

- Inventory management covers assets, vouchers, maintenance, territorial/facility scope, documentation milestones, PDF generation, and voucher email delivery. Shared validation, formatting, facility scope, and PDF logic live in `src/features/inventory/`; preserve the associated database authorization and RLS rules when changing access behavior.
- Authorized events and scheduled infrastructure works have dedicated API/query modules and pages. Scheduled works include date-based status and status filtering; event access and facility access are permission- and scope-aware.
- Daily and monthly admissions use `src/api/admissions.api.ts`, `src/api/ingresos.api.ts`, and `src/queries/admissions/`. Access is scoped to facilities and editing/deletion follows page permissions.

## Build, Test, and Development Commands

- `npm install` installs the locked dependencies.
- `npm run dev` starts Vite with hot-module replacement.
- `npm run build` runs TypeScript project builds and emits a production bundle to `dist/`.
- `npm run lint` checks TypeScript/React code with ESLint.
- `npm run preview` serves the production build locally.
- `docker compose up` starts the full local stack (Postgres, Auth, PostgREST, Edge Runtime, gateway and Vite) with synthetic data at `http://localhost:5173`; `docker compose down -v` resets it. See `docs/agentes/entorno-local.md`.
- `npm run seed:generate` regenerates `supabase/seed.sql` from `supabase/seed/generate.mjs` (fixed seed; commit the result).

There is no automated test script or test directory yet (they are introduced in Phase 2 of the assistant plan; see `docs/agentes/arquitectura/11-estrategia-de-pruebas.md`). Before opening a change, run `npm run lint` and `npm run build`, then exercise affected flows in `npm run dev`.

When a change affects Supabase behavior, include a timestamped migration for durable schema, RPC, policy, or permission changes. Keep Edge Function runtime code in its function folder and document operational or manual SQL separately. Check frontend permission guards and database authorization together for access-control changes.

## Multi-agent query assistant

An in-app chat that answers natural-language questions about inventory, admissions and events through six AI agents running in the `chat` Supabase Edge Function, using OpenAI models via the Responses API. Start at `docs/agentes/README.md` (architecture in `docs/agentes/arquitectura/`, phases with owners and tasks in `docs/agentes/fases/`, decisions in `docs/agentes/decisiones.md`). To execute a phase or task agentically, use the `ejecutar-fase` skill: Claude Code reads it from `.claude/skills/ejecutar-fase/` and Codex from `.agents/skills/ejecutar-fase/` (a symlink to the same folder, with Codex metadata in `agents/openai.yaml`). Usage examples: `docs/agentes/fases/como-usar-la-skill.md`.

- Branch from `integracion/agentes-ia` as `<lane>/<task-id>-<slug>` and open PRs against it. Never commit, push or open PRs to `main`.
- The execution log is shown read-only to `heroe`/`admin` users at `home/bitacora-asistente` (`src/portal/pages/assistant-log/`), through `public.agentes_bitacora_consultas` and `public.agentes_bitacora_detalle`.
- Agents depend on the `LLMProvider` interface, never on the OpenAI SDK directly. Automated tests always use `LLM_PROVIDER=fake`; never call OpenAI from tests or CI.
- Generated SQL always goes through the SQL validator and `public.agentes_ejecutar_consulta` with the caller's JWT. Every agent execution writes to `agentes.agent_execution_log`. On missing data return `FALTA_INFO`, `SIN_DATOS` or `ESCALAR`; never invent figures.
- Develop only against the local Docker stack with synthetic data. `OPENAI_API_KEY` lives only in `.env.docker` or Supabase secrets, never in `VITE_*` or committed files.
- AI may write any task, including those marked [núcleo] (SQL validator, figure verifier, orchestrator flow, system prompts). [núcleo] means "a team member must understand it well enough to explain and defend it", not "AI must not write it". For a [núcleo] task the agent must, before closing it: (1) state the design before coding, (2) explain the finished code to the person in detail (flow, edge cases, rejected alternatives, how it is tested, likely pitch questions) and (3) check their understanding with a few questions. A [núcleo] task is not done until the person confirms they understand it. [humano] tasks (decisions, accounts, organization data) still cannot be done by an agent.
- Always log AI assistance in `docs/agentes/uso-ia.md` (tool, type of use, what was modified by hand, reviewer), including [núcleo] tasks.
- Test commands added in Phase 2: `npm run test` (Vitest), `npm run test:functions` (Deno), `npm run test:db` (pgTAP), `npm run test:e2e` (Playwright), `npm run test:all`.

## Coding Style & Naming Conventions

Use TypeScript for application code, two-space indentation, semicolons, and trailing commas as used by existing React files. Use `PascalCase` for components and pages (`TicketsByFacility.tsx`), `camelCase` for functions/hooks (`useTicketsQuery.ts`), and lowercase dotted roles for types (`ticket.response.ts`). Prefer the `@/` alias for imports under `src/`. Keep API response types distinct from app-domain interfaces and map external data at the boundary.

ESLint uses the recommended JavaScript, TypeScript, React Hooks, and React Refresh rules. Resolve lint errors rather than suppressing them unless there is a documented exception. Use TanStack Query for remote server state and Zustand only for shared client state; keep form validation in the existing Zod schemas where a domain provides them.

## Commit & Pull Request Guidelines

Follow the repository's Conventional Commit style: `feat: add facility report`, `fix: validate ingresos response`, or `refactor: remove unused import`. Keep commits focused and imperative. Pull requests should describe the behavior change, link the relevant issue when available, note any required `VITE_*` or Supabase configuration, and include screenshots for visible UI changes. Confirm linting, production build, and relevant manual paths in the PR description.

## Security & Configuration

Browser-facing endpoints are read from `import.meta.env.VITE_*` variables. Do not commit credentials, tokens, or `.env` files. Treat Supabase service-role secrets as server-only and keep them confined to the Edge Function environment.

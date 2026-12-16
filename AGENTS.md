# AGENTS.md

## Multiagent workflow
- Development and review follow `.opencode/instructions/multiagent-system.md`, auto-loaded by `opencode.json`.
- 11 read-only specialists live in `.opencode/agents/agente-01-*` through `agente-11-*`; invoke them by ID. They analyze and propose; the primary agent implements.
- Reviews report findings as CRÍTICO/ALTO/MEDIO/BAJO with sections: Diagnóstico, Hallazgos, Recomendaciones, Implementación, Validación, Resultado.
- Repo-specific facts in this file override the generic protocol; never claim a verification ran unless it did.

## Knowledge base (second brain)
- Stack best-practices reference: local Obsidian/PARA vault at `C:\Users\rdizaguirreoliveros\OneDrive - Confederación Deportiva Autónoma De Guatemala\Escritorio\web_apps\second_brain` (notes under `03 - Resources/Desarrollo Web/`).
- Technology-to-note mapping and usage rules are in `.opencode/instructions/second-brain.md` (auto-loaded by `opencode.json`). Before implementing/reviewing a stack technology, consult the matching note when accessible.
- The vault is guidance only; this file and existing code prevail on conflict. Do not modify the vault or store secrets there unless the user explicitly asks.

## Setup and commands
- Use npm (`package-lock.json`). Run `npm install` first; `node_modules` is not committed and `npx` otherwise tries to hit the registry.
- `npm run dev` — Vite dev server.
- `npm run build` — `tsc -b && vite build`; this is the only full TypeScript check. Run it before finishing.
- `npm test` — Vitest. Single file: `npm test -- src/lib/handleDate.test.ts`; single case: `npm test -- -t "name"`. The config forces `VITE_ASISTENTE_SIMULADO=true` and zero latency, so tests never touch the network or a model.
- `npm run test:functions` — Deno tests for `supabase/functions/chat` (fake provider, no keys). Single file: `deno test --config supabase/functions/chat/deno.json --allow-env --allow-read <path>`.
- `npm run lint` — full ESLint. Legacy violations exist; compare against the baseline instead of mass-fixing unrelated files.
- `npm run seed:generate` — deterministically rewrites the committed `supabase/seed.sql`; commit the result.
- pgTAP tests are in `supabase/tests/*.test.sql` and need a running local Supabase database (no Docker/compose files are committed).
- Stale scripts: `test:e2e`, `test:demo`, `test:evidencias`, `eval`, `lint:agentes`, and `test:all` reference `e2e/`, `evaluacion/`, or `playwright.config.ts`, which are missing from the working tree. Do not treat their failures as code regressions.

## Architecture
- React 19 + TypeScript + Vite. Entry is `src/main.tsx` → `src/SGNControlApp.tsx`; routes and guards are in `src/app.router.tsx` using `createHashRouter`, so URLs look like `/#/home/...`.
- Layers: `src/api/*` remote access, `src/queries/*` TanStack Query hooks, `src/store/*` Zustand state, `src/features/<domain>/*` domain logic, `src/portal/pages/<domain>/*` route pages, `src/components/ui/*` shadcn primitives, plus `src/interfaces/`, `src/mappers/`, and `src/helpers/`.
- Add a portal page in three places: route in `src/app.router.tsx`, sidebar item in `src/components/AdminSideBar.tsx`, key in `src/constants/pagePermissions.ts`. The key's value must be the exact Spanish label stored in `public.paginas`, so add a migration that inserts the page/permission (follow existing migration examples).
- `PermissionRoute` checks view only. Pages call `useGetPermissionsByPage` for create/edit/delete. `heroe` bypasses all checks; `admin` has hard-coded exceptions (notably visit reports/schedule and daily admissions) in `src/hooks/usePermissions.ts` — keep those unless the task is an authorization change.
- Supabase client: `src/supabase/client.ts` using `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Prefer public `vw_*` views and RPCs. Some legacy APIs still call `.schema("rrhh"|"visitas"|"autorizacion")`, while `supabase/config.toml` exposes only `public, graphql_public, ingresos, eventos` locally — verify those flows against the target project.
- `supabase/migrations/` is authoritative for schema, RPC, RLS, and permissions. Root `schema.sql` is a partial legacy snapshot (through 2026-10-22, without RLS/functions/views); `supabase/manual/` is one-off operational SQL, not migrations. `auto_expose_new_tables = false`, so new tables need explicit grants/views.
- Edge Functions live in `supabase/functions/`: `chat`, `crear-usuario`, `enviar-vale-inventario`, configured in `supabase/config.toml`. `chat` sets `verify_jwt = false` only so CORS preflight reaches it; the handler still validates JWT + the `asistente` permission.
- Assistant: the frontend calls `${VITE_SUPABASE_URL}/functions/v1/chat`; `VITE_ASISTENTE_SIMULADO=true` swaps in local scenarios. Server `LLM_PROVIDER` defaults to `fake`; the real paths are `deepseek`/`openai` and need server-side keys. Never let automated tests or eval call a real model.
- Assistant SQL runs through `public.agentes_ejecutar_consulta` with the caller's JWT under RLS and a function whitelist; executions log to `agentes.agent_execution_log`. Keep the `agentes` schema unexposed and use its RPCs.

## Conventions and gotchas
- Use `@/*` imports (`src` alias). `tsconfig.app.json` is strict with `verbatimModuleSyntax` and `erasableSyntaxOnly`: use `import type`, and avoid enums, namespaces, and parameter properties.
- No formatter is configured and no CI workflows are committed; match the file's existing quote/semicolon style.
- Tailwind v4 runs through the Vite plugin: do not create `tailwind.config.js` or PostCSS configs. Use semantic tokens (`bg-background`, `text-muted-foreground`) and `cn()`; raw palette colors break dark mode. For styling work, load the repo `tailwind-css` skill.
- React Compiler is enabled in `vite.config.ts`: dev/build are slower and `react-hooks/incompatible-library` warnings for TanStack Table/React Hook Form are expected.
- Root `README.md` is the stock Vite template; this file and the code are the sources of truth.
- Browser code reads only `VITE_*`. Never commit `.env*` or expose `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_APPS_SCRIPT_API_KEY`, or the Supabase service-role key. `chat` must use a concrete `ALLOWED_ORIGIN`, never `*`.

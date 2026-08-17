# Repository Guidelines

## Project Structure & Module Organization

This is a React 19 + TypeScript dashboard built with Vite. Application startup is in `src/main.tsx`; `src/SGNControlApp.tsx` composes providers and routing. Keep domain code close to its layer:

- `src/api/` contains remote-data access, with subfolders such as `auth/`, `personal/`, and `travels/`.
- `src/queries/` wraps API calls in TanStack Query hooks; `src/store/` contains Zustand state.
- `src/components/` holds shared UI, while feature-specific code belongs in `src/features/<feature>/` and route pages in `src/portal/`, `src/auth/`, or `src/publicPage/`.
- `src/interfaces/`, `src/mappers/`, and `src/helpers/` define types, response transformations, and reusable calculations.
- `supabase/` contains the Supabase configuration and Deno Edge Function (`functions/crear-usuario`). Static assets are in `public/` and `src/assets/`.

## Build, Test, and Development Commands

- `npm install` installs the locked dependencies.
- `npm run dev` starts Vite with hot-module replacement.
- `npm run build` runs TypeScript project builds and emits a production bundle to `dist/`.
- `npm run lint` checks TypeScript/React code with ESLint.
- `npm run preview` serves the production build locally.

There is no automated test script or test directory currently. Before opening a change, run `npm run lint` and `npm run build`, then exercise affected flows in `npm run dev`.

## Coding Style & Naming Conventions

Use TypeScript for application code, two-space indentation, semicolons, and trailing commas as used by existing React files. Use `PascalCase` for components and pages (`TicketsByFacility.tsx`), `camelCase` for functions/hooks (`useTicketsQuery.ts`), and lowercase dotted roles for types (`ticket.response.ts`). Prefer the `@/` alias for imports under `src/`. Keep API response types distinct from app-domain interfaces and map external data at the boundary.

ESLint uses the recommended JavaScript, TypeScript, React Hooks, and React Refresh rules. Resolve lint errors rather than suppressing them unless there is a documented exception.

## Commit & Pull Request Guidelines

Follow the repository's Conventional Commit style: `feat: add facility report`, `fix: validate ingresos response`, or `refactor: remove unused import`. Keep commits focused and imperative. Pull requests should describe the behavior change, link the relevant issue when available, note any required `VITE_*` or Supabase configuration, and include screenshots for visible UI changes. Confirm linting, production build, and relevant manual paths in the PR description.

## Security & Configuration

Browser-facing endpoints are read from `import.meta.env.VITE_*` variables. Do not commit credentials, tokens, or `.env` files. Treat Supabase service-role secrets as server-only and keep them confined to the Edge Function environment.

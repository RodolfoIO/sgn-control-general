# 6. Herramientas y componentes

Servicios y librerías externas que usa el proyecto y componentes que el equipo debe crear, con su ubicación y carril responsable (carriles en [09-equipo-y-ramas.md](09-equipo-y-ramas.md)).

## Servicios y librerías externas

| Herramienta | Para qué | Notas |
|---|---|---|
| Plataforma de OpenAI (organización y proyecto) | Modelos `gpt-6-luna` y `gpt-6.1-sol` | Un proyecto para SGN Control, presupuesto y alertas desde el primer día |
| Llave de API por entorno | Autenticar la Edge Function | En `.env.docker` (local) o *secrets* de Supabase; nunca en el repositorio ni en `VITE_*` |
| SDK `openai` (`npm:openai`) | Cliente de la Responses API y `openai/helpers/zod` | Verificar en Deno en el spike de la Fase 2. Plan B: `fetch` a `/v1/responses` |
| Zod | Contrato de agentes y salidas estructuradas | El proyecto ya usa Zod 4; confirmar compatibilidad con `zodTextFormat` en el spike |
| Parser SQL de PostgreSQL (`libpg-query` WASM o `pgsql-ast-parser`) | Validador de SQL | Probar en Deno antes de elegir |
| Docker y Docker Compose | Entorno local completo | Implementado en la Fase 0 |
| `@faker-js/faker` | Datos sintéticos reproducibles | Implementado en la Fase 0 |
| Supabase CLI | *Secrets*, despliegue de funciones, `db advisors` | Ya se usa en el proyecto |
| pgTAP | Pruebas de RLS, de la RPC y de permisos | La imagen `supabase/postgres` incluye la extensión. Se ejecuta con `psql` contra el compose (`npm run test:db`), porque `supabase test db` requiere el stack de `supabase start` |
| Deno test | Pruebas de la Edge Function con el proveedor falso | `npm run test:functions` |
| Vitest + Testing Library | Pruebas de componentes y hooks del chat | `npm run test` |
| Playwright | Pruebas de extremo a extremo en el navegador contra el compose | `npm run test:e2e`, proveedor falso con escenarios |
| GitHub Actions | CI con lint, build y las cuatro capas de prueba | Ver [11-estrategia-de-pruebas.md](11-estrategia-de-pruebas.md) |
| `pg_cron` (opcional) | Retención de la bitácora | Para limitar datos sensibles almacenados |

## Componentes por crear

| Componente | Ubicación | Carril | Fase |
|---|---|---|---|
| Compose, *gateway*, generador de datos y usuarios de prueba | raíz, `docker/`, `supabase/seed/` | A, B, C | 0 (hecho) |
| Corrección de `crear-usuario` (validar llamador) | `supabase/functions/crear-usuario/` | A | 2 |
| Esquema `agentes`, bitácora, valoración y funciones de registro | `supabase/migrations/` | A | 2 |
| Permiso de página `asistente` en `paginas` y `acceso_paginas` | `supabase/migrations/` y `supabase/seed/` | A | 2 |
| Vistas `agentes.*` por dominio | `supabase/migrations/` | A | 4 |
| RPC `public.agentes_ejecutar_consulta(dominio, sql)` | `supabase/migrations/` | A | 4 |
| Pruebas pgTAP y su ejecutor | `supabase/tests/`, `docker/test/pgtap.sh` | A | 2 en adelante |
| Edge Function `chat` y módulos `agents/` | `supabase/functions/chat/` | B | 2 a 6 |
| Tipos del flujo, tabla de transiciones y ejecutor genérico [núcleo] (D-010) | `supabase/functions/chat/flujo/` | B | 2 (tipos y ejecutor mínimo) y 3 |
| `LLMProvider`, adaptador OpenAI y proveedor falso con escenarios | `supabase/functions/chat/providers/` | B | 2 |
| Contrato (tipos y esquemas Zod) | `supabase/functions/chat/contract.ts`, copia de tipos en `src/features/agents/` | B y C | 2 |
| Validador de SQL [núcleo], verificador de cifras [núcleo], filtro de alcance | `supabase/functions/chat/guards/` | B | 4 a 6 |
| Catálogos de esquema y ejemplos por dominio | `supabase/functions/chat/domains/` | Un dominio por persona | 4 |
| Notificación del estado `ESCALAR` | Patrón de `enviar-vale-inventario` o módulo de tickets | B | 5 |
| Chat, hook TanStack Query y ruta | `src/features/agents/`, `src/queries/agents/`, `src/portal/pages/assistant/` | C | 2 (simulado) y 7 |
| Infraestructura de pruebas: Vitest, Playwright y scripts | `vitest.config.ts`, `playwright.config.ts`, `e2e/`, `package.json` | C (Deno: B; pgTAP: A) | 2 |
| CI | `.github/workflows/agentes.yml` | C | 2 |
| Línea base, `dominios.md`, `evaluacion/preguntas.json` | `docs/agentes/`, `evaluacion/` | C con el dueño del producto | 1 |
| Script de evaluación | `evaluacion/run.ts` | C | 8 |
| Registro de uso de IA | `docs/agentes/uso-ia.md` | Todos | Continuo |

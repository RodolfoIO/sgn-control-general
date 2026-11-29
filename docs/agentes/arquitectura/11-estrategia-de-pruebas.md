# 11. Estrategia de pruebas

Qué se prueba, con qué herramienta, con qué comando y cuándo. Hoy el repositorio no tiene pruebas ni CI; la infraestructura se crea en la Fase 2 (tareas `F2-A3`, `F2-B3`, `F2-C3` y `F2-C4`). Ninguna prueba automática llama a OpenAI.

## Capas

| Capa | Herramienta | Qué cubre | Dónde | Comando | Carril |
|---|---|---|---|---|---|
| Base de datos | pgTAP vía `psql` en el compose | RLS por usuario de prueba, RPC solo lectura, vistas sin RRHH, permisos de bitácora, permiso `asistente` | `supabase/tests/*.test.sql` | `npm run test:db` | A |
| Edge Function | Deno test | Contrato Zod, `LLMProvider` falso, nodos aislados con `ContextoNodo` falso, tabla de transiciones y ejecutor del flujo, validador de SQL, verificador de cifras, filtro de alcance, registrador de bitácora | `supabase/functions/chat/**/*_test.ts` | `npm run test:functions` | B |
| Frontend | Vitest + Testing Library | Componente de chat, estados, hook de TanStack Query con `/chat` simulado | `src/**/*.test.tsx` | `npm run test` | C |
| Extremo a extremo | Playwright (Chromium) | Flujos reales en el navegador contra el compose con `LLM_PROVIDER=fake` y escenarios | `e2e/*.spec.ts` | `npm run test:e2e` | C |
| Evaluación | `evaluacion/run.ts` con el modelo real | Aciertos, rechazos correctos, tiempo y costo | `evaluacion/` | `npm run eval` (manual, con llave) | C |

Calidad estática, en cada cambio: `npm run lint`, `npm run build`, `deno lint` y `deno check` sobre `supabase/functions/chat/`.

## Scripts a añadir en `package.json` (Fase 2)

```json
{
  "test": "vitest run",
  "test:functions": "deno test --allow-env --allow-read supabase/functions/chat",
  "test:db": "sh docker/test/pgtap.sh",
  "test:e2e": "playwright test",
  "test:all": "npm run lint && npm run build && npm run test && npm run test:functions && npm run test:db && npm run test:e2e",
  "eval": "deno run --allow-net --allow-env --allow-read --allow-write evaluacion/run.ts"
}
```

Si Deno no está instalado localmente, `test:functions` puede correr en un contenedor `denoland/deno` con versión fija (misma mayor que `deno_version` en `supabase/config.toml`). Se decide en `F2-B3`.

## pgTAP contra el compose

`supabase test db` necesita el stack de `supabase start`; con el compose propio se usa un ejecutor:

- `docker/test/pgtap.sh` crea la extensión `pgtap` si falta y ejecuta cada `supabase/tests/*.test.sql` con `docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1`, fallando si alguna prueba falla.
- Cada prueba corre dentro de `begin; ... rollback;` para no alterar el seed.
- Para simular un usuario: `set local role authenticated;` y `set local request.jwt.claims = '{"sub":"<uuid del usuario de prueba>","role":"authenticated"}';`.

## Playwright contra el compose

- `playwright.config.ts` con `baseURL: http://localhost:5173`, un proyecto Chromium, `retries: 1` en CI y `trace: on-first-retry`.
- Precondición: `docker compose up -d --wait` con `LLM_PROVIDER=fake`. En CI se levanta el compose en el *job*.
- Sesiones por usuario de prueba guardadas con `storageState` en un *setup project* (`e2e/auth.setup.ts`), con los cuatro usuarios de [../entorno-local.md](../entorno-local.md).
- Selectores por rol y texto accesible (`getByRole`, `getByLabel`); añadir `data-testid` solo en el componente nuevo del chat.
- Esperar estados visibles, nunca tiempos fijos.
- Las respuestas vienen de los escenarios del proveedor falso, así que son deterministas, pero el SQL sí pasa por la RPC real y RLS.

Casos mínimos (crecen por fase):

| Caso | Usuario | Fase |
|---|---|---|
| La ruta del asistente no aparece y la URL directa redirige | `sinasistente@sgn.test` | 2 |
| Eco de extremo a extremo y fila en la bitácora | `admin@sgn.test` | 2 |
| Pregunta ambigua muestra `FALTA_INFO` con campo de respuesta | `admin@sgn.test` | 3 |
| Pregunta ajena muestra rechazo | `admin@sgn.test` | 3 |
| Pregunta de inventario muestra respuesta y SQL desplegable | `admin@sgn.test` | 4 |
| Mismo escenario con menos filas por RLS territorial | `region@sgn.test` | 4 |
| Pregunta de ingresos no devuelve datos | `inventario@sgn.test` | 4 |
| Hueco intencional (*Estadio San Marcos*, junio 2026) muestra `SIN_DATOS` | `admin@sgn.test` | 5 |
| Valoración útil / no útil se guarda | `admin@sgn.test` | 7 |

## Pruebas obligatorias por componente

| Componente | Casos mínimos |
|---|---|
| Validador de SQL | Ver [04-gobernanza-y-seguridad.md](04-gobernanza-y-seguridad.md#seguridad-del-sql). Tabla de casos aceptados y rechazados, cada uno con el motivo esperado |
| RPC | Escritura rechazada aunque se llame directo; timeout; límite de filas; dominio inválido; RLS aplicada por usuario |
| Verificador de cifras | Cifra presente, ausente, formateada (`1,234.50`, `12 %`, `$3,000`), derivada (suma, promedio, porcentaje) |
| Orquestador | Plan válido, plan con dominio inexistente rechazado, plan vacío, varios dominios |
| Contrato | Cada salida de agente válida e inválida contra su esquema; reintento y `ESCALAR` |
| Bitácora | Una fila por agente con `trace_id`, tokens y estado; también en errores |

## CI (`.github/workflows/agentes.yml`, Fase 2)

En cada PR hacia `integracion/agentes-ia`:

1. `npm ci`, `npm run lint`, `npm run build`.
2. `npm run test` y `npm run test:functions`.
3. `docker compose up -d --wait`, `npm run test:db`, `npx playwright install --with-deps chromium`, `npm run test:e2e`; publicar el reporte de Playwright como artefacto.
4. `supabase db advisors` (o equivalente) sobre la base local, cuando esté disponible.

Sin `OPENAI_API_KEY` en CI. La evaluación con el modelo real se ejecuta a mano en la Fase 8.

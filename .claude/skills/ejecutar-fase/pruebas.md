# Pruebas automatizadas: guía operativa

Complemento de `docs/agentes/arquitectura/11-estrategia-de-pruebas.md`. Ninguna prueba llama a OpenAI.

## Preparar el entorno

```bash
docker compose up -d --wait            # LLM_PROVIDER=fake por defecto (docker/local.env)
docker compose ps                      # todos healthy; migrate y seed terminados con código 0
```

Comprueba que no haya `LLM_PROVIDER=openai` en `.env.docker` antes de correr pruebas; si lo hay, pide a la persona que lo comente o ejecuta con `LLM_PROVIDER=fake docker compose up -d functions`.

## pgTAP (`npm run test:db`)

- Archivos: `supabase/tests/<tema>.test.sql`, cada uno envuelto en `begin; select plan(n); ... select * from finish(); rollback;`.
- Simular usuario de prueba:

```sql
set local role authenticated;
set local request.jwt.claims = '{"sub":"<uuid>","role":"authenticated"}';
```

  Los UUID salen de `supabase/seed.sql` (busca el correo en `auth.users`).
- Comprobar que algo falla: `select throws_ok($$ <sql> $$, '<sqlstate>');`.
- Comprobar visibilidad por RLS: compara `count(*)` entre `admin@sgn.test` y `region@sgn.test` con los valores de `docs/agentes/entorno-local.md`.

## Deno (`npm run test:functions`)

- Archivos `*_test.ts` junto al módulo (`guards/validador-sql_test.ts`).
- `Deno.test` con `jsr:@std/assert`; versión fijada en el `deno.json` de la función.
- Inyecta dependencias: los agentes reciben `LLMProvider`, cliente de RPC y registrador como parámetros, para usar el proveedor falso y dobles en memoria.
- Para tablas de casos (validador), usa un arreglo `{ sql, aceptado, motivo }` y un `Deno.test` por fila con `t.step`.

## Vitest (`npm run test`)

- Archivos `*.test.tsx` junto al componente.
- Testing Library: consulta por rol y texto (`getByRole('button', { name: /enviar/i })`).
- Envuelve en `QueryClientProvider` con un cliente nuevo por prueba y `retry: false`.
- Simula `/chat` con el modo simulado del cliente o con un `fetch` falso; nunca contra el compose.

## Playwright (`npm run test:e2e`)

- Archivos en `e2e/`; sesiones por usuario creadas en `e2e/auth.setup.ts` y reutilizadas con `test.use({ storageState: 'e2e/.auth/<usuario>.json' })` (`e2e/.auth/` en `.gitignore`).
- Las respuestas del chat vienen de los escenarios del proveedor falso (`supabase/functions/chat/providers/fake/escenarios.json`); cada caso E2E usa la pregunta exacta del escenario.
- Espera estados visibles, nunca tiempos fijos:

```ts
await page.getByRole('textbox', { name: /pregunta/i }).fill('¿Cuántos bienes tiene el Estadio San Marcos?');
await page.getByRole('button', { name: /enviar/i }).click();
await expect(page.getByTestId('chat-estado')).toHaveText(/respuesta/i);
await page.getByRole('button', { name: /ver consulta/i }).click();
await expect(page.getByText(/select/i)).toBeVisible();
```

- Para comprobar la bitácora desde una prueba, usa una función auxiliar que ejecute `docker compose exec -T db psql -U postgres -tAc "<consulta>"` con `child_process`, solo en pruebas.
- Si falla, revisa `playwright-report/` y la traza (`npx playwright show-trace`); adjunta la ruta en el reporte.
- Para depurar visualmente durante el desarrollo: `npx playwright test --headed` o `--ui`.

## Matriz rápida por fase

| Fase | pgTAP | Deno | Vitest | Playwright |
|---|---|---|---|---|
| 2 | Bitácora, permiso | Auth, contrato, eco, bitácora | Estados simulados | Permiso de ruta, eco |
| 3 | — | Enrutamiento, rechazo | — | `FALTA_INFO`, fuera de alcance |
| 4 | RPC, RLS, RRHH | Validador, dominio | — | RLS por usuario |
| 5 | — | Verificador, estados | — | `SIN_DATOS` con huecos del seed |
| 6 | — | Adversarias | — | RRHH y escritura rechazadas |
| 7 | — | — | Estados, valoración, errores | Flujo con los 4 usuarios |
| 8 | — | Script de evaluación con falso | — | — |

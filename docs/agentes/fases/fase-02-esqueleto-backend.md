# Fase 2: Esqueleto, bitácora, chat simulado e infraestructura de pruebas

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participan | A (bitácora, permiso, pgTAP, `crear-usuario`), C (chat simulado, Vitest, Playwright, CI) |
| Estado | Por iniciar |
| Fechas | 3–9 nov 2026 |
| Depende de | Fase 0 |
| Desbloquea | Fases 3, 4, 7 |
| Cierra con | **H1: eco de extremo a extremo** |

## Objetivo

Tener el camino completo funcionando con un agente de eco: navegador → `/functions/v1/chat` → proveedor falso → bitácora → respuesta en pantalla, con permisos y las cuatro capas de prueba en CI.

## Lecturas obligatorias

- [../arquitectura/02-arquitectura.md](../arquitectura/02-arquitectura.md)
- [../arquitectura/03-agentes-y-contrato.md](../arquitectura/03-agentes-y-contrato.md)
- [../arquitectura/04-gobernanza-y-seguridad.md](../arquitectura/04-gobernanza-y-seguridad.md#bitácora-de-ejecución)
- [../arquitectura/05-proveedor-openai.md](../arquitectura/05-proveedor-openai.md)
- [../arquitectura/11-estrategia-de-pruebas.md](../arquitectura/11-estrategia-de-pruebas.md)

## Tareas

### Todos

- [ ] `F2-T1` Congelar contratos (4 nov): `contract.ts` con el sobre y la forma de `/chat`, firma de la RPC, estructura de la bitácora, formato de escenarios del proveedor falso. PR propio revisado por los tres.

### Carril A

- [ ] `F2-A1` Migración: esquema `agentes`, `agentes.agent_execution_log`, `agentes.agent_feedback`, `public.agentes_registrar_ejecucion()` (`SECURITY DEFINER`, `search_path` fijo) y `public.agentes_valorar()`. RLS: lectura de la bitácora solo para administración.
- [ ] `F2-A2` Permiso de página `asistente`: migración en `public.paginas` siguiendo el patrón de migraciones anteriores, y en el generador del seed asignarlo a `admin`, `region` e `inventario`, no a `sinasistente`. Regenerar `supabase/seed.sql`.
- [ ] `F2-A3` Ejecutor `docker/test/pgtap.sh` y script `test:db`. Pruebas: el cliente no puede leer ni escribir la bitácora directamente; la función de registro inserta; `sinasistente` no tiene el permiso.
- [ ] `F2-A4` Corregir `crear-usuario`: validar el JWT del llamador y su permiso de administración antes de usar la llave de servicio. Prueba que demuestre el rechazo sin JWT y con un usuario sin permiso.

### Carril B

- [ ] `F2-B1` Spike de 1 día en el runtime del compose: `npm:openai` con `responses.parse` y `zodTextFormat` (con Zod 4), parser SQL candidato, y tiempo máximo de ejecución de la Edge Function. Resultado y versiones fijadas en `docs/agentes/spike-deno.md`; decisiones en `decisiones.md`.
- [ ] `F2-B2` Edge Function `supabase/functions/chat/`: validación de JWT y del permiso `asistente` dentro de la función, validación de la petición con Zod, `trace_id`, agente de eco, registrador que escribe una fila por agente, CORS. Registrar en `supabase/config.toml` con `verify_jwt = true`.
- [ ] `F2-B3` `LLMProvider` con adaptador `openai` (no se llama en pruebas) y proveedor `fake` con escenarios; `config.ts` de modelos. Pruebas Deno y script `test:functions`.

### Carril C

- [ ] `F2-C1` Página del asistente en `src/portal/pages/assistant/` con ruta `home/asistente` protegida por `PermissionRoute` y una entrada nueva en `PAGE_PERMISSIONS`; enlace en el menú solo con permiso. Hook en `src/queries/agents/` y tipos del contrato en `src/features/agents/`.
- [ ] `F2-C2` Modo simulado del cliente (`VITE_ASISTENTE_SIMULADO=true`) que devuelve cada estado del contrato, para avanzar sin backend.
- [ ] `F2-C3` Vitest + Testing Library: configuración, script `test` y pruebas del componente con el modo simulado.
- [ ] `F2-C4` Playwright: `playwright.config.ts`, `e2e/auth.setup.ts` con los usuarios de prueba, casos de la Fase 2 y script `test:e2e`. CI en `.github/workflows/agentes.yml` con las cuatro capas.

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| pgTAP | Permisos de bitácora; función de registro; permiso `asistente` por usuario |
| Deno | Petición inválida → 400; sin JWT → 401; sin permiso → 403; eco devuelve sobre válido; una fila de bitácora por ejecución con tokens simulados; el proveedor falso cumple el esquema |
| Vitest | El componente muestra cada estado del modo simulado; carga y error |
| Playwright | `sinasistente` no ve el enlace y la URL directa redirige; `admin` envía una pregunta y ve la respuesta de eco; la fila aparece en la bitácora (consulta con `psql` desde la prueba o RPC de administración) |

## Criterios de aceptación (H1)

- [ ] `npm run test:all` en verde en local y en CI.
- [ ] Con `LLM_PROVIDER=fake` y sin llave, el chat responde en el compose.
- [ ] `select count(*) from agentes.agent_execution_log where trace_id = '<trace>'` devuelve una fila por agente ejecutado, con hora, entrada, salida, estado y tokens.
- [ ] `crear-usuario` rechaza llamadas sin JWT válido de administración.
- [ ] Spike documentado con versiones fijadas y plan B si algo falló.

## Fuera de alcance

- Agentes reales, SQL y vistas (Fases 3 y 4).
- Llamadas a OpenAI (solo se comprueba en el spike, a mano, con la llave de quien lo ejecute).

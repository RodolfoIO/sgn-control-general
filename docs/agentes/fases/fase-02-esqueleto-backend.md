# Fase 2: Esqueleto, bitácora, chat simulado e infraestructura de pruebas

| Ficha | |
|---|---|
| Responsable | Carril B |
| Participan | A (bitácora, permiso, pgTAP, `crear-usuario`), C (chat simulado, Vitest, Playwright, CI) |
| Estado | Hecha con proveedor falso (27 nov); pendiente spike con OpenAI y revisión cruzada |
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

- [ ] `F2-T1` Congelar contratos (4 nov): `contract.ts` con el sobre y la forma de `/chat`, firma de la RPC, estructura de la bitácora, formato de escenarios del proveedor falso, tipos del flujo en `flujo/types.ts` (`EstadoFlujo`, `Nodo`, `ContextoNodo`, `NombreNodo`) y regla de combinación de dominios en paralelo (D-010, ver [03-agentes-y-contrato.md](../arquitectura/03-agentes-y-contrato.md#forma-de-los-nodos-y-del-flujo)). PR propio revisado por los tres. — *Congelado por A en `a/F2-T1-contratos` (15 nov) e integrado con el código de B en `b/F2-F8-carril-b`; las extensiones aditivas de B (D-013) esperan la aprobación de A y la revisión de C.*

**Estado de `F2-T1` (15 nov 2026):** esquemas, tipos, formato de escenarios y
regla de combinación implementados y probados con Deno. La casilla permanece
abierta hasta completar la revisión de los tres carriles.

### Carril A

- [x] `F2-A1` Migración: esquema `agentes`, `agentes.agent_execution_log`, `agentes.agent_feedback`, `public.agentes_registrar_ejecucion()` (`SECURITY DEFINER`, `search_path` fijo) y `public.agentes_valorar()`. RLS: lectura de la bitácora solo para administración.
- [x] `F2-A2` Permiso de página `asistente`: migración en `public.paginas` siguiendo el patrón de migraciones anteriores, y en el generador del seed asignarlo a `admin`, `region` e `inventario`, no a `sinasistente`. Regenerar `supabase/seed.sql`.
- [x] `F2-A3` Ejecutor `docker/test/pgtap.sh` y script `test:db`. Pruebas: el cliente no puede leer ni escribir la bitácora directamente; la función de registro inserta; `sinasistente` no tiene el permiso.
- [x] `F2-A4` Corregir `crear-usuario`: validar el JWT del llamador y su permiso de administración antes de usar la llave de servicio. Prueba que demuestre el rechazo sin JWT y con un usuario sin permiso.

### Carril B

- [ ] `F2-B1` Spike de 1 día en el runtime del compose: `npm:openai` con `responses.parse` y `zodTextFormat` (con Zod 4), parser SQL candidato y tiempo máximo de ejecución de la Edge Function. Con la llave de quien ejecuta el spike, medir la latencia de 5 llamadas seguidas y la de 3 llamadas en paralelo con `Promise.all`. Como dato para D-010 (máximo 2 horas, sin adoptarlo): comprobar si `npm:@langchain/langgraph` carga en el runtime y compila un grafo de dos nodos. Resultado y versiones fijadas en `docs/agentes/spike-deno.md`; decisiones en `decisiones.md`. — *Parcial (14 nov): runtime, parser y LangGraph verificados; latencia con OpenAI pendiente de llave (F1-T2).*
- [x] `F2-B2` Edge Function `supabase/functions/chat/`: validación de JWT y del permiso `asistente` dentro de la función, validación de la petición con Zod, `trace_id`, agente de eco escrito como `Nodo` y ejecutado por un ejecutor mínimo (eco → `fin`), registrador que escribe una fila por nodo, CORS. Registrar en `supabase/config.toml` con `verify_jwt = true`.
- [x] `F2-B3` `LLMProvider` con adaptador `openai` (no se llama en pruebas) y proveedor `fake` con escenarios; `config.ts` de modelos. Pruebas Deno y script `test:functions`.

### Carril C

- [x] `F2-C1` Página del asistente en `src/portal/pages/assistant/` con ruta `home/asistente` protegida por `PermissionRoute` y una entrada nueva en `PAGE_PERMISSIONS`; enlace en el menú solo con permiso. Hook en `src/queries/agents/` y tipos del contrato en `src/features/agents/`.
- [x] `F2-C2` Modo simulado del cliente (`VITE_ASISTENTE_SIMULADO=true`) que devuelve cada estado del contrato, para avanzar sin backend. — *Hecho 27 nov con IA; pendiente revisión de Cristian (modo simulado `VITE_ASISTENTE_SIMULADO`)*
- [x] `F2-C3` Vitest + Testing Library: configuración, script `test` y pruebas del componente con el modo simulado. — *Hecho 27 nov con IA; 63 pruebas Vitest en verde; pendiente revisión de Cristian*
- [x] `F2-C4` Playwright: `playwright.config.ts`, `e2e/auth.setup.ts` con los usuarios de prueba, casos de la Fase 2 y script `test:e2e`. CI en `.github/workflows/agentes.yml` con las cuatro capas. — *Playwright (permisos, estados, valoración, tema oscuro y demo) y CI `.github/workflows/agentes.yml` escritos el 27 nov con IA; 21 specs en verde contra el compose (`test:e2e`), más `test:demo` y `test:evidencias` (ver `../evidencias/2026-11-27/`); CI sin ejecutar todavía en GitHub; pendiente revisión de Cristian*

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| pgTAP | Permisos de bitácora; función de registro; permiso `asistente` por usuario |
| Deno | Petición inválida → 400; sin JWT → 401; sin permiso → 403; eco devuelve sobre válido; una fila de bitácora por ejecución con tokens simulados; el proveedor falso cumple el esquema |
| Vitest | El componente muestra cada estado del modo simulado; carga y error |
| Playwright | `sinasistente` no ve el enlace y la URL directa redirige; `admin` envía una pregunta y ve la respuesta de eco; la fila aparece en la bitácora (consulta con `psql` desde la prueba o RPC de administración) |

## Criterios de aceptación (H1)

- [ ] `npm run test:all` en verde en local y en CI. — *Deno (601), Vitest (63) y pgTAP (92) en verde el 27 nov; Playwright (21) en verde; `npm run lint` global arrastra 50 errores previos de `src/` (usar `lint:agentes`)*
- [x] Con `LLM_PROVIDER=fake` y sin llave, el chat responde en el compose. — *Verificado el 27 nov en el compose (corrida `fake-rpc`, 49 preguntas)*
- [x] `select count(*) from agentes.agent_execution_log where trace_id = '<trace>'` devuelve una fila por agente ejecutado, con hora, entrada, salida, estado y tokens. — *Cubierto por pruebas Deno y pgTAP; consultas de revisión en `../consultas-bitacora.md`*
- [x] `crear-usuario` rechaza llamadas sin JWT válido de administración.
- [ ] Spike documentado con versiones fijadas y plan B si algo falló, latencia secuencial frente a paralela y resultado de la prueba de carga de LangGraph (dato para D-010).

## Fuera de alcance

- Agentes reales, SQL y vistas (Fases 3 y 4).
- Llamadas a OpenAI (solo se comprueba en el spike, a mano, con la llave de quien lo ejecute).

# Registro de decisiones

Decisiones de arquitectura y de proyecto del asistente multiagente. Una entrada por decisión; no se borran, se marcan como reemplazadas. Las decisiones pendientes indican la fase que las resuelve.

| ID | Fecha | Estado | Decisión | Quién decide |
|---|---|---|---|---|
| D-001 | 2 nov 2026 | Vigente | Proveedor del modelo: OpenAI (Responses API) en lugar de la API de Claude | Dueño del producto |
| D-002 | 26 oct 2026 | Vigente | Orquestación propia en una Edge Function de Supabase (`chat`), sin servidor nuevo | Equipo |
| D-003 | 26 oct 2026 | Vigente | El SQL generado se ejecuta con el JWT del usuario sobre vistas `agentes.*` | Equipo |
| D-004 | 28 oct 2026 | Vigente | Desarrollo, CI, evaluación y demo solo con datos sintéticos en Docker local | Equipo |
| D-005 | 28 oct 2026 | Vigente | RRHH y datos personales fuera de la primera versión | Equipo |
| D-006 | 2 nov 2026 | Vigente | Pruebas en cuatro capas: Deno test, Vitest, pgTAP y Playwright; evaluación con el modelo real aparte | Equipo |
| D-007 | — | Pendiente (Fase 4) | Cómo se garantiza la solo lectura del agente: transacción `READ ONLY` + vistas, o rol `agente_lectura` | Carril A |
| D-008 | — | Pendiente (Fase 1) | Vistas y columnas exactas por dominio | Dueño del producto con carril C |
| D-009 | — | Pendiente (Fase 8) | Configuración final de modelos por agente | Equipo, con la evaluación |

## D-001: OpenAI como proveedor del modelo

- **Contexto:** la versión del 28 de octubre usaba la Messages API de Anthropic. El dueño del producto decidió usar OpenAI.
- **Decisión:** el adaptador de producción de `LLMProvider` usa el SDK oficial `openai` con la Responses API, salidas estructuradas con Zod (`zodTextFormat`) y `store: false`. Modelos iniciales: `gpt-6-luna` en comunicación y orquestador, `gpt-6.1-sol` en dominios y analista (ver [arquitectura/05-proveedor-openai.md](arquitectura/05-proveedor-openai.md)).
- **Consecuencias:**
  - Costo prácticamente igual: Luna y Sol 6.1 tienen los mismos precios por token que Haiku 5.5 y Sonnet 5.5 (verificado el 2 nov 2026).
  - Cambian variables (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`), el ejemplo de adaptador, los campos de uso en la bitácora (`cached_tokens`, `reasoning_tokens`) y la configuración de razonamiento (`reasoning.effort`).
  - Sin cambios en agentes, contrato JSON, validador, RPC, bitácora, frontend ni preguntas de prueba, gracias a `LLMProvider`.
  - La API de Claude queda como adaptador alternativo documentado en [arquitectura/07-alternativas.md](arquitectura/07-alternativas.md).
  - Antes del piloto con datos reales se anexan a la autorización los términos vigentes de uso de datos de la API de OpenAI.

## D-007: solo lectura del agente (pendiente)

Validación del 2 nov 2026: la versión anterior pedía a la vez un rol `agente_lectura` y una RPC `SECURITY INVOKER` que corre con el JWT del usuario. Dentro de esa RPC el rol activo es `authenticated`, no `agente_lectura`, y las políticas RLS están escritas para `authenticated`, así que las dos ideas no se combinan sin trabajo adicional. Opciones:

1. **Recomendada:** sin rol nuevo. La RPC fija `SET LOCAL transaction_read_only = on`, `statement_timeout` y `search_path = agentes`, envuelve el SQL en una subconsulta con `LIMIT`, y `authenticated` solo tiene `USAGE` sobre `agentes` (no expuesto en PostgREST) y `SELECT` sobre sus vistas.
2. Rol `agente_lectura` miembro de `authenticated` con `SET LOCAL ROLE` dentro de la RPC: añade defensa, pero complica permisos y pruebas.

Se decide en `F4-A1` con pruebas pgTAP que demuestren que ninguna escritura es posible.

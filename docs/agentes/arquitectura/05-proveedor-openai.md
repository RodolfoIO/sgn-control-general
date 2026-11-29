# Proveedor del modelo: DeepSeek

El flujo depende de `LLMProvider`, nunca de un SDK específico. La decisión vigente es D-028 en [decisiones.md](../decisiones.md); D-001 documenta el proveedor anterior.

## Selección

| Adaptador | Uso | Configuración |
|---|---|---|
| `deepseek` | Uso real | `LLM_PROVIDER=deepseek` y `DEEPSEEK_API_KEY` |
| `fake` | Desarrollo local, pruebas y CI | `LLM_PROVIDER=fake` (predeterminado) |
| `openai` | Compatibilidad histórica | `LLM_PROVIDER=openai` y `OPENAI_API_KEY` |

Los secretos van solo en `.env.docker` o en Supabase Secrets. Nunca en variables `VITE_*` ni en archivos versionados.

## DeepSeek

`providers/deepseek.ts` llama por HTTPS a `https://api.deepseek.com/chat/completions`. El adaptador envía mensajes de sistema y usuario, solicita `response_format: { type: "json_object" }` y desactiva razonamiento para agentes con esfuerzo `none`; para el resto lo habilita. El presupuesto de tokens y el timeout se establecen por llamada.

La salida JSON de la API garantiza JSON sintáctico, no que cumpla nuestro contrato. Por eso cada respuesta se parsea y se valida de nuevo con el esquema Zod del agente. Una salida truncada, vacía, mal formada o fuera del contrato falla cerrada como error del proveedor. La llamada no ejecuta SQL: el analista pasa por el validador y la RPC existente.

Modelo inicial: `deepseek-flash`. Se puede sobrescribir por agente con `LLM_MODEL_COMUNICACION`, `LLM_MODEL_ORQUESTADOR`, `LLM_MODEL_DOMINIO`, `LLM_MODEL_ANALISTA` y variantes `_COMUNICACION_SALIDA`. `LLM_EFFORT_*` admite `none`, `low`, `medium` y `high`; DeepSeek mapea `medium` a `high`.

Variables:

| Variable | Propósito |
|---|---|
| `LLM_PROVIDER` | `fake` (predeterminado), `deepseek` o `openai` |
| `DEEPSEEK_API_KEY` | Llave del proyecto DeepSeek; solo servidor |
| `DEEPSEEK_BASE_URL` | Opcional; predeterminado `https://api.deepseek.com` |
| `LLM_MODEL_*` | Modelo por agente |
| `LLM_EFFORT_*` | Esfuerzo de razonamiento por agente |

La tarifa del costo estimado de `deepseek-flash` usa precio pico y puede quedar desactualizada; comprobar la página de [modelos y precios de DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/) antes de operar. El modelo real aún requiere pruebas manuales con una llave y datos sintéticos antes del piloto.

## Proveedor falso

`providers/fake.ts` genera resultados válidos y deterministas para pruebas, sin red ni llave. Todas las pruebas automatizadas y CI deben seguir usando `LLM_PROVIDER=fake`; nunca deben llamar al proveedor real.

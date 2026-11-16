# 5. Proveedor del modelo: OpenAI

Cómo se aísla el proveedor detrás de una interfaz propia, cómo se configura el adaptador de OpenAI y cómo se trabaja sin conexión con el proveedor falso. Decisión: D-001 en [../decisiones.md](../decisiones.md).

## Interfaz propia

El código de los agentes depende de una interfaz propia y nunca del SDK de un proveedor. Cambiar de proveedor o de opción ([07-alternativas.md](07-alternativas.md)) solo reemplaza el adaptador.

```typescript
// supabase/functions/chat/providers/types.ts
import type { z } from "npm:zod@4";

export type Esfuerzo = "none" | "low" | "medium" | "high";

export interface LlamadaLLM<T extends z.ZodTypeAny> {
  agente: string;          // para la bitácora
  modelo: string;
  esfuerzo: Esfuerzo;
  sistema: string;         // prompt de sistema estable (primero, para aprovechar caché)
  entrada: string;         // pregunta, plan o datos delimitados
  esquema: T;              // contrato del agente (ver 03-agentes-y-contrato.md)
  maxTokensSalida: number;
}

export interface ResultadoLLM<T> {
  salida: T;
  uso: { entrada: number; cache: number; salida: number; razonamiento: number };
  modelo: string;
  respuestaId: string | null;
}

export interface LLMProvider {
  nombre: "openai" | "fake";
  generar<T extends z.ZodTypeAny>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>>;
}
```

Se implementan dos adaptadores desde el inicio:

| Adaptador | Uso | Selección |
|---|---|---|
| `openai` | Corridas manuales, evaluación (Fase 8), demo y piloto | `LLM_PROVIDER=openai` y `OPENAI_API_KEY` |
| `fake` | Desarrollo sin llave, pruebas unitarias, Playwright y CI | `LLM_PROVIDER=fake` (valor por defecto en `docker/local.env`) |

## Adaptador de OpenAI

Responses API con el SDK oficial `openai` en Deno y salidas estructuradas con Zod. Ejemplo orientativo (fijar la versión del paquete en el spike de la Fase 2):

```typescript
// supabase/functions/chat/providers/openai.ts
import OpenAI from "npm:openai@<versión fija>";
import { zodTextFormat } from "npm:openai@<versión fija>/helpers/zod";

const client = new OpenAI({ apiKey: Deno.env.get("OPENAI_API_KEY") });

const response = await client.responses.parse({
  model: "gpt-6-luna",
  reasoning: { effort: "none" },          // comunicación y orquestador
  max_output_tokens: 1024,                // incluye tokens de razonamiento
  store: false,                           // no guardar estado en OpenAI
  instructions: PROMPT_COMUNICACION,      // estable: favorece el prompt caching
  input: pregunta,
  text: { format: zodTextFormat(EsquemaComunicacion, "comunicacion") },
});

if (response.status === "incomplete") {
  // p. ej. incomplete_details.reason === "max_output_tokens": reintentar o ESCALAR
}
const salida = response.output_parsed;    // null si el modelo se negó (refusal) → ESCALAR

// A la bitácora:
// response.id
// response.usage.input_tokens
// response.usage.input_tokens_details.cached_tokens
// response.usage.output_tokens
// response.usage.output_tokens_details.reasoning_tokens
```

Reglas del adaptador:

- Un solo lugar construye el cliente; la llave nunca se registra ni se devuelve en errores.
- Manejar negativas (`refusal`), respuestas incompletas y errores HTTP 429/5xx con un reintento con espera exponencial; después, estado `ESCALAR`.
- Timeout por llamada menor que el límite de la Edge Function (medir en el spike).
- Se registra una fila de bitácora por llamada, también si falla.

## Modelos y configuración

Los modelos y el esfuerzo por agente viven en un solo archivo (`supabase/functions/chat/config.ts`) y pueden sobrescribirse por variable de entorno para experimentar sin cambiar código.

| Agente | Modelo inicial | `reasoning.effort` | `max_output_tokens` | Variable de sobrescritura |
|---|---|---|---|---|
| Comunicación | `gpt-6-luna` | `none` | 1024 | `OPENAI_MODEL_COMUNICACION` |
| Orquestador | `gpt-6-luna` | `none` | 512 | `OPENAI_MODEL_ORQUESTADOR` |
| Dominio | `gpt-6.1-sol` | `medium` | 2048 | `OPENAI_MODEL_DOMINIO` |
| Analista | `gpt-6.1-sol` | `low` | 1536 | `OPENAI_MODEL_ANALISTA` |

Datos de los modelos verificados el 2 nov 2026 en la documentación de OpenAI: ambos admiten Responses API, salidas estructuradas y Batch; contexto de 1,050,000 tokens y salida máxima de 128,000. `gpt-6-luna` admite esfuerzo `none` a `max`; `gpt-6.1-sol`, de `low` a `max` (no admite `none`).

## Prompt caching

OpenAI aplica caché de prompts de forma automática sobre el prefijo repetido de la petición (prompts largos; verificar el mínimo vigente). Para aprovecharla:

- Poner primero lo estable: instrucciones del agente, catálogo de vistas del dominio y ejemplos. Lo variable (pregunta, datos) va al final.
- No interpolar fechas, `trace_id` ni datos del usuario en el prompt de sistema.
- Opcional: `prompt_cache_key` por agente para mejorar la tasa de aciertos de caché (verificar el parámetro vigente).
- Medir con `usage.input_tokens_details.cached_tokens` en la bitácora.

## Proveedor falso

`supabase/functions/chat/providers/fake.ts` devuelve salidas válidas según el esquema de cada agente, de forma determinista:

- Por defecto, respuestas genéricas válidas (sirve para el eco de la Fase 2).
- Con **escenarios** (`providers/fake/escenarios.json`): para una pregunta exacta devuelve el plan, el SQL y la respuesta del analista definidos. Esto permite pruebas de extremo a extremo (Playwright) que pasan por la RPC real y RLS sin llamar a OpenAI.
- Reporta tokens simulados para que la bitácora y los cálculos de costo se prueben igual.

## Variables de entorno

| Variable | Dónde | Valor local por defecto |
|---|---|---|
| `LLM_PROVIDER` | `docker/local.env`, sobrescribible en `.env.docker`; *secret* en Supabase | `fake` |
| `OPENAI_API_KEY` | Solo `.env.docker` o *secrets* de Supabase | vacío |
| `OPENAI_MODEL_*` | Opcionales, igual que arriba | sin definir (usa `config.ts`) |

## Preparación de la cuenta (dueño del producto o responsable técnico)

1. Una organización de OpenAI para el equipo, con un **proyecto** para SGN Control.
2. Una llave por entorno (local de quien evalúa, piloto), con alcance al proyecto.
3. Presupuesto del proyecto y alertas de uso el primer día (por ejemplo, avisos a $30 y $100; techo en [08-costos.md](08-costos.md)).
4. Revisar los términos de uso de datos vigentes y guardarlos para la autorización del piloto.

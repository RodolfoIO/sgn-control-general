// Adaptador de DeepSeek Chat Completions. Las respuestas se validan localmente con los
// contratos Zod; el modo JSON de la API no reemplaza esa validación.
import { z } from "zod";
import {
  ErrorProveedor,
  type LlamadaLLM,
  type LLMProvider,
  type ResultadoLLM,
} from "./types.ts";

const TIMEOUTS: Record<string, number> = {
  comunicacion_entrada: 20_000,
  comunicacion_salida: 20_000,
  orquestador: 20_000,
  dominio: 40_000,
  analista: 40_000,
};

const MODELOS_CON_RAZONAMIENTO = new Set(["deepseek-reasoner"]);

interface OpcionesDeepSeek {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}

function timeoutPara(agente: string): number {
  return TIMEOUTS[agente] ?? (agente.startsWith("dominio_") ? TIMEOUTS.dominio : 40_000);
}

export function crearProveedorDeepSeek(opciones: OpcionesDeepSeek): LLMProvider {
  const fetchApi = opciones.fetch ?? fetch;
  const baseUrl = (opciones.baseUrl ?? "https://api.deepseek.com").replace(/\/$/, "");

  return {
    nombre: "deepseek",
    async generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>> {
      const timeout = timeoutPara(llamada.agente);
      const permiteRazonamiento = MODELOS_CON_RAZONAMIENTO.has(llamada.modelo);
      const parametrosRazonamiento = permiteRazonamiento
        ? {
          thinking: { type: llamada.esfuerzo === "none" ? "disabled" : "enabled" },
          ...(llamada.esfuerzo !== "none"
            ? { reasoning_effort: llamada.esfuerzo === "medium" ? "high" : llamada.esfuerzo }
            : {}),
        }
        : {};
      let respuesta: Response;
      try {
        respuesta = await fetchApi(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "authorization": `Bearer ${opciones.apiKey}`,
            "content-type": "application/json",
          },
          signal: AbortSignal.timeout(timeout),
          body: JSON.stringify({
            model: llamada.modelo,
            messages: [
              {
                role: "system",
                content: `${llamada.sistema}\n\nResponde únicamente con un objeto JSON válido que cumpla este esquema:\n${JSON.stringify(z.toJSONSchema(llamada.esquema))}`,
              },
              { role: "user", content: llamada.entrada },
            ],
            response_format: { type: "json_object" },
            max_tokens: llamada.maxTokensSalida,
            ...parametrosRazonamiento,
            stream: false,
          }),
        });
      } catch (error) {
        if ((error as { name?: string })?.name === "TimeoutError") {
          throw new ErrorProveedor("timeout", `timeout en ${llamada.agente} (${timeout} ms)`);
        }
        throw new ErrorProveedor("http", `error de red con DeepSeek en ${llamada.agente}`);
      }

      if (!respuesta.ok) {
        throw new ErrorProveedor("http", `DeepSeek devolvió HTTP ${respuesta.status}`, {
          status: respuesta.status,
        });
      }

      let cuerpo: {
        id?: string;
        model?: string;
        choices?: Array<{ finish_reason?: string; message?: { content?: string | null; refusal?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_cache_hit_tokens?: number };
      };
      try {
        cuerpo = await respuesta.json();
      } catch {
        throw new ErrorProveedor("salida_invalida", `respuesta inválida de DeepSeek en ${llamada.agente}`);
      }
      const choice = cuerpo.choices?.[0];
      const uso = {
        entrada: cuerpo.usage?.prompt_tokens ?? 0,
        cache: cuerpo.usage?.prompt_cache_hit_tokens ?? 0,
        salida: cuerpo.usage?.completion_tokens ?? 0,
        razonamiento: 0,
      };
      const respuestaId = cuerpo.id ?? null;
      if (choice?.finish_reason === "length") {
        throw new ErrorProveedor("incompleta", "DeepSeek alcanzó el límite de salida", { uso, respuestaId });
      }
      if (choice?.message?.refusal || !choice?.message?.content) {
        throw new ErrorProveedor(choice?.message?.refusal ? "negativa" : "salida_invalida", `DeepSeek no produjo JSON en ${llamada.agente}`, { uso, respuestaId });
      }

      let json: unknown;
      try {
        json = JSON.parse(choice.message.content);
      } catch {
        throw new ErrorProveedor("salida_invalida", `JSON inválido de DeepSeek en ${llamada.agente}`, { uso, respuestaId });
      }
      const validacion = llamada.esquema.safeParse(json);
      if (!validacion.success) {
        throw new ErrorProveedor("salida_invalida", `salida fuera de contrato en ${llamada.agente}`, { uso, respuestaId });
      }
      return {
        salida: validacion.data,
        uso,
        modelo: cuerpo.model ?? llamada.modelo,
        respuestaId,
      };
    },
  };
}

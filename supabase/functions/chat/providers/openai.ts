// Adaptador de OpenAI (Responses API + salidas estructuradas con Zod).
// NUNCA se llama desde pruebas: las pruebas inyectan un cliente doble.
// Versión del SDK fijada en deno.json; verificar en el spike F2-B1 contra Edge Runtime 1.77.4.

import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import {
  ErrorProveedor,
  type LlamadaLLM,
  type LLMProvider,
  type ResultadoLLM,
  type UsoTokens,
} from "./types.ts";

/** Subconjunto del SDK que usa el adaptador (permite inyectar un doble en pruebas). */
export interface ClienteResponses {
  responses: {
    parse(
      cuerpo: Record<string, unknown>,
      opciones?: { signal?: AbortSignal },
    ): Promise<RespuestaParseada>;
  };
}

export interface RespuestaParseada {
  id: string;
  model: string;
  status?: string | null;
  incomplete_details?: { reason?: string | null } | null;
  output_parsed: unknown;
  output?: unknown[];
  usage?: {
    input_tokens?: number;
    input_tokens_details?: { cached_tokens?: number } | null;
    output_tokens?: number;
    output_tokens_details?: { reasoning_tokens?: number } | null;
  } | null;
}

export interface OpcionesOpenAI {
  apiKey: string;
  /** Tiempo máximo por llamada; debe quedar por debajo del límite de la Edge Function. */
  timeoutMs?: number;
  /** Reintentos del SDK ante 429/5xx/red, con espera exponencial. */
  maxReintentos?: number;
  cliente?: ClienteResponses;
}

function usoDe(r: RespuestaParseada): UsoTokens {
  return {
    entrada: r.usage?.input_tokens ?? 0,
    cache: r.usage?.input_tokens_details?.cached_tokens ?? 0,
    salida: r.usage?.output_tokens ?? 0,
    razonamiento: r.usage?.output_tokens_details?.reasoning_tokens ?? 0,
  };
}

function hayNegativa(r: RespuestaParseada): boolean {
  return JSON.stringify(r.output ?? []).includes('"type":"refusal"');
}

export function crearProveedorOpenAI(opciones: OpcionesOpenAI): LLMProvider {
  const timeoutMs = opciones.timeoutMs ?? 45_000;
  const cliente: ClienteResponses = opciones.cliente ??
    (new OpenAI({
      apiKey: opciones.apiKey,
      maxRetries: opciones.maxReintentos ?? 1,
      timeout: timeoutMs,
    }) as unknown as ClienteResponses);

  return {
    nombre: "openai",
    async generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>> {
      let r: RespuestaParseada;
      try {
        r = await cliente.responses.parse(
          {
            model: llamada.modelo,
            reasoning: { effort: llamada.esfuerzo },
            max_output_tokens: llamada.maxTokensSalida,
            store: false,
            instructions: llamada.sistema,
            input: llamada.entrada,
            text: { format: zodTextFormat(llamada.esquema, llamada.agente.replace(/\W/g, "_")) },
          },
          { signal: AbortSignal.timeout(timeoutMs) },
        );
      } catch (e) {
        // Nunca se incluye la llave ni el cuerpo de la petición en el mensaje.
        const status = (e as { status?: number }).status;
        const esTimeout = e instanceof DOMException && e.name === "TimeoutError" ||
          (e as { name?: string }).name === "APIConnectionTimeoutError";
        if (esTimeout) throw new ErrorProveedor("timeout", `timeout en ${llamada.agente}`);
        if (e instanceof Error && e.name === "ZodError") {
          throw new ErrorProveedor("salida_invalida", `salida inválida en ${llamada.agente}`);
        }
        throw new ErrorProveedor("http", `error del proveedor en ${llamada.agente}`, { status });
      }

      const uso = usoDe(r);
      if (r.status === "incomplete") {
        throw new ErrorProveedor(
          "incompleta",
          `respuesta incompleta (${r.incomplete_details?.reason ?? "desconocido"})`,
          { uso, respuestaId: r.id },
        );
      }
      if (r.output_parsed == null) {
        const tipo = hayNegativa(r) ? "negativa" : "salida_invalida";
        throw new ErrorProveedor(tipo, `sin salida parseada en ${llamada.agente}`, {
          uso,
          respuestaId: r.id,
        });
      }
      // Segunda validación en la función (el contrato no confía en el proveedor).
      const v = llamada.esquema.safeParse(r.output_parsed);
      if (!v.success) {
        throw new ErrorProveedor(
          "salida_invalida",
          `salida fuera de contrato en ${llamada.agente}`,
          {
            uso,
            respuestaId: r.id,
          },
        );
      }
      return { salida: v.data, uso, modelo: r.model, respuestaId: r.id };
    },
  };
}

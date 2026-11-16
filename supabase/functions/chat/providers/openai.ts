// Adaptador de OpenAI (Responses API + salidas estructuradas con Zod).
// NUNCA se llama desde pruebas: las pruebas inyectan un cliente doble.
// Versión del SDK fijada en deno.json; verificar en el spike F2-B1 contra Edge Runtime 1.77.4.
//
// Endurecimiento (F8-B1, recomendaciones de docs/agentes/spike-deno.md):
// - El SDK va con `maxRetries: 0`: los reintentos los decide este adaptador, que sabe qué
//   errores vale la pena repetir y puede probarse sin dormir (`esperar` y `aleatorio` inyectables).
// - Solo se reintenta lo transitorio: HTTP 429, HTTP 5xx y errores de red (sin status). Como
//   máximo `maxReintentos` veces (2 por defecto), con espera exponencial + jitter, o la que pida
//   el servidor en `retry-after` / `retry-after-ms` si viene (con tope: si pide esperar más que
//   `maxEsperaMs`, no se reintenta y se devuelve el error, para no consumir el presupuesto global).
// - NUNCA se reintenta: 400/401/403/404/422, negativa del modelo, salida inválida, respuesta
//   incompleta ni timeout (un timeout ya consumió el tiempo de la llamada; repetirlo puede duplicar
//   la latencia y agotar el presupuesto de 120 s del flujo). La salida inválida la reintenta el
//   ejecutor del flujo (reintento uniforme), no el adaptador.
// - Timeout por llamada según el agente (`timeoutsPorAgente`): 20 s comunicación/orquestador,
//   40 s dominio/analista. El corte es duro: además de abortar la petición, se deja de esperar.
// - Los mensajes de error nunca incluyen la llave, el cuerpo de la petición ni el texto del error
//   original del SDK (que puede repetir la llave, p. ej. "Incorrect API key provided: sk-…").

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

/** Opciones por petición que el adaptador pasa al SDK. */
export interface OpcionesPeticion {
  signal?: AbortSignal;
  timeout?: number;
  maxRetries?: number;
}

/** Subconjunto del SDK que usa el adaptador (permite inyectar un doble en pruebas). */
export interface ClienteResponses {
  responses: {
    parse(
      cuerpo: Record<string, unknown>,
      opciones?: OpcionesPeticion,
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

/**
 * Timeout por llamada según el agente, en milisegundos. La clave es el nombre exacto del agente
 * (`comunicacion_entrada`, `orquestador`, `analista`…) o `dominio`, que cubre a todos los
 * `dominio_<d>`.
 */
export type TimeoutsPorAgente = Partial<Record<string, number>>;

/** Valores recomendados por el spike F2-B1 (docs/agentes/spike-deno.md). */
export const TIMEOUTS_SPIKE: Readonly<Record<string, number>> = Object.freeze({
  comunicacion_entrada: 20_000,
  comunicacion_salida: 20_000,
  orquestador: 20_000,
  dominio: 40_000,
  analista: 40_000,
});

export interface OpcionesOpenAI {
  apiKey: string;
  /**
   * Timeout para un agente que no aparece en `timeoutsPorAgente` (40 s por defecto). Todos deben
   * quedar por debajo del presupuesto global del flujo (120 s) y del límite de la función (150 s).
   */
  timeoutMs?: number;
  /** Se combinan sobre `TIMEOUTS_SPIKE`. */
  timeoutsPorAgente?: TimeoutsPorAgente;
  /** Reintentos propios ante 429/5xx/red (2 por defecto). El SDK siempre va con 0. */
  maxReintentos?: number;
  /** Espera base del primer reintento (500 ms por defecto); se duplica en cada intento. */
  esperaBaseMs?: number;
  /** Tope de cualquier espera entre intentos, incluida la de `retry-after` (8 s por defecto). */
  maxEsperaMs?: number;
  /** Inyectables para probar sin dormir ni azar. */
  esperar?: (ms: number) => Promise<void>;
  aleatorio?: () => number;
  cliente?: ClienteResponses;
}

const TIMEOUT_POR_DEFECTO = 40_000;
const REINTENTOS_POR_DEFECTO = 2;
const ESPERA_BASE_POR_DEFECTO = 500;
const MAX_ESPERA_POR_DEFECTO = 8_000;

/** Timeout que corresponde a un agente. Exportada para pruebas. */
export function timeoutPara(
  agente: string,
  opciones: Pick<OpcionesOpenAI, "timeoutMs" | "timeoutsPorAgente"> = {},
): number {
  const tabla: TimeoutsPorAgente = { ...TIMEOUTS_SPIKE, ...opciones.timeoutsPorAgente };
  const exacto = tabla[agente];
  if (exacto !== undefined) return exacto;
  if (agente.startsWith("dominio_") && tabla.dominio !== undefined) return tabla.dominio;
  return opciones.timeoutMs ?? TIMEOUT_POR_DEFECTO;
}

/**
 * Opciones con que se construye el SDK real. Exportada para probar que `maxRetries` es 0.
 * `timeout` es el mayor de la tabla: el corte real lo hace el adaptador por agente.
 */
export function opcionesSdk(opciones: OpcionesOpenAI) {
  const tabla = { ...TIMEOUTS_SPIKE, ...opciones.timeoutsPorAgente };
  const valores = Object.values(tabla).filter((v): v is number => typeof v === "number");
  return {
    apiKey: opciones.apiKey,
    maxRetries: 0,
    timeout: Math.max(opciones.timeoutMs ?? TIMEOUT_POR_DEFECTO, ...valores),
  };
}

// ---------------------------------------------------------------------------
// Clasificación de errores
// ---------------------------------------------------------------------------

/** Lo que el adaptador sabe de un error del SDK, sin su mensaje. */
export interface ErrorClasificado {
  status: number | undefined;
  reintentable: boolean;
  /** Espera pedida por el servidor, si la hay. */
  retryAfterMs: number | null;
}

function encabezado(headers: unknown, nombre: string): string | null {
  if (!headers) return null;
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(nombre);
  const valor = (headers as Record<string, unknown>)[nombre];
  return typeof valor === "string" ? valor : null;
}

/** Lee `retry-after-ms` o `retry-after` (segundos o fecha HTTP). Exportada para pruebas. */
export function leerRetryAfter(headers: unknown, ahora = Date.now()): number | null {
  const ms = encabezado(headers, "retry-after-ms");
  if (ms !== null && /^\d+(\.\d+)?$/.test(ms.trim())) return Number(ms);
  const valor = encabezado(headers, "retry-after");
  if (valor === null) return null;
  if (/^\d+(\.\d+)?$/.test(valor.trim())) return Number(valor) * 1000;
  const fecha = Date.parse(valor);
  return Number.isNaN(fecha) ? null : Math.max(0, fecha - ahora);
}

/** Exportada para pruebas. Nunca mira `e.message`. */
export function clasificarError(e: unknown): ErrorClasificado {
  const status = (e as { status?: unknown })?.status;
  const s = typeof status === "number" ? status : undefined;
  const nombre = (e as { name?: string })?.name ?? "";
  // Red: el SDK lanza APIConnectionError (sin status); fetch lanza TypeError.
  const deRed = s === undefined &&
    (nombre === "APIConnectionError" || nombre === "TypeError" || nombre === "FetchError");
  const reintentable = s === 429 || (s !== undefined && s >= 500 && s <= 599) || deRed;
  return {
    status: s,
    reintentable,
    retryAfterMs: reintentable ? leerRetryAfter((e as { headers?: unknown })?.headers) : null,
  };
}

/** Espera exponencial con jitter "igual": entre la mitad y el total de base·2^intento. */
export function esperaExponencial(
  intento: number,
  aleatorio: () => number,
  baseMs = ESPERA_BASE_POR_DEFECTO,
  maxMs = MAX_ESPERA_POR_DEFECTO,
): number {
  const techo = Math.min(maxMs, baseMs * 2 ** intento);
  return Math.round(techo / 2 + aleatorio() * (techo / 2));
}

// ---------------------------------------------------------------------------
// Adaptador
// ---------------------------------------------------------------------------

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

const VENCIDO = Symbol("vencido");

/** Ejecuta una petición con corte duro a `ms`: aborta y deja de esperar aunque el SDK no ceda. */
async function conTimeout<T>(
  ms: number,
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<T | typeof VENCIDO> {
  const control = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<typeof VENCIDO>((resolver) => {
    temporizador = setTimeout(() => {
      control.abort(new DOMException("timeout", "TimeoutError"));
      resolver(VENCIDO);
    }, ms);
  });
  try {
    const peticion = fn(control.signal);
    // Si la petición pierde la carrera y rechaza después, el rechazo no debe quedar suelto.
    peticion.catch(() => {});
    return await Promise.race([peticion, vencido]);
  } finally {
    clearTimeout(temporizador);
  }
}

const esTimeoutDelSdk = (e: unknown) =>
  (e instanceof DOMException && e.name === "TimeoutError") ||
  (e as { name?: string })?.name === "APIConnectionTimeoutError";

export function crearProveedorOpenAI(opciones: OpcionesOpenAI): LLMProvider {
  const maxReintentos = Math.max(0, opciones.maxReintentos ?? REINTENTOS_POR_DEFECTO);
  const esperaBase = opciones.esperaBaseMs ?? ESPERA_BASE_POR_DEFECTO;
  const maxEspera = opciones.maxEsperaMs ?? MAX_ESPERA_POR_DEFECTO;
  const esperar = opciones.esperar ??
    ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const aleatorio = opciones.aleatorio ?? Math.random;
  const cliente: ClienteResponses = opciones.cliente ??
    (new OpenAI(opcionesSdk(opciones)) as unknown as ClienteResponses);

  async function pedir(
    cuerpo: Record<string, unknown>,
    agente: string,
  ): Promise<RespuestaParseada> {
    const timeoutMs = timeoutPara(agente, opciones);
    for (let intento = 0;; intento++) {
      let r: RespuestaParseada | typeof VENCIDO;
      try {
        r = await conTimeout(
          timeoutMs,
          (signal) =>
            cliente.responses.parse(cuerpo, { signal, timeout: timeoutMs, maxRetries: 0 }),
        );
      } catch (e) {
        if (esTimeoutDelSdk(e)) {
          throw new ErrorProveedor("timeout", `timeout en ${agente} (${timeoutMs} ms)`);
        }
        if (e instanceof Error && e.name === "ZodError") {
          throw new ErrorProveedor("salida_invalida", `salida inválida en ${agente}`);
        }
        const c = clasificarError(e);
        const intentos = intento + 1;
        const detalle = `${c.status ?? "red"}, ${intentos} intento${intentos > 1 ? "s" : ""}`;
        const fallo = new ErrorProveedor("http", `error del proveedor en ${agente} (${detalle})`, {
          status: c.status,
        });
        if (!c.reintentable || intento >= maxReintentos) throw fallo;
        if (c.retryAfterMs !== null && c.retryAfterMs > maxEspera) throw fallo;
        await esperar(
          c.retryAfterMs ?? esperaExponencial(intento, aleatorio, esperaBase, maxEspera),
        );
        continue;
      }
      if (r === VENCIDO) {
        throw new ErrorProveedor("timeout", `timeout en ${agente} (${timeoutMs} ms)`);
      }
      return r;
    }
  }

  return {
    nombre: "openai",
    async generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>> {
      const r = await pedir({
        model: llamada.modelo,
        reasoning: { effort: llamada.esfuerzo },
        max_output_tokens: llamada.maxTokensSalida,
        store: false,
        instructions: llamada.sistema,
        input: llamada.entrada,
        text: { format: zodTextFormat(llamada.esquema, llamada.agente.replace(/\W/g, "_")) },
      }, llamada.agente);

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

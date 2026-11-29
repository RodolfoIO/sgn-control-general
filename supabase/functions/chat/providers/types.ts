// Interfaz propia del proveedor del modelo (D-001, 05-proveedor-openai.md).
// Los agentes dependen de esta interfaz, nunca del SDK de OpenAI.

import type { z } from "zod";

export type Esfuerzo = "none" | "low" | "medium" | "high";

export interface LlamadaLLM<T extends z.ZodType> {
  /** Nombre del agente, para la bitácora y para elegir la respuesta del proveedor falso. */
  agente: string;
  modelo: string;
  esfuerzo: Esfuerzo;
  /** Prompt de sistema estable (primero, para aprovechar la caché de prompts). */
  sistema: string;
  /** Parte variable: pregunta, plan o datos delimitados. */
  entrada: string;
  /** Contrato del agente (ver contract.ts). */
  esquema: T;
  maxTokensSalida: number;
  /**
   * Extensión B (D-013): clave para que el proveedor falso encuentre el escenario
   * (normalmente la pregunta original del usuario). El adaptador de OpenAI la ignora.
   */
  claveEscenario?: string;
}

export interface UsoTokens {
  entrada: number;
  cache: number;
  salida: number;
  razonamiento: number;
}

export interface ResultadoLLM<T> {
  salida: T;
  uso: UsoTokens;
  modelo: string;
  respuestaId: string | null;
}

export interface LLMProvider {
  nombre: "deepseek" | "openai" | "fake";
  generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>>;
}

/**
 * Motivo por el que una llamada al modelo no produjo una salida utilizable.
 * - `salida_invalida`: la salida no cumple el esquema (el ejecutor reintenta una vez).
 * - `negativa`: el modelo se negó (refusal).
 * - `incompleta`: se cortó, p. ej. por `max_output_tokens`.
 * - `http`: error HTTP del proveedor (429/5xx ya reintentados por el adaptador).
 * - `timeout`: se superó el tiempo máximo por llamada.
 */
export type TipoErrorProveedor = "salida_invalida" | "negativa" | "incompleta" | "http" | "timeout";

export class ErrorProveedor extends Error {
  constructor(
    readonly tipo: TipoErrorProveedor,
    mensaje: string,
    readonly detalle: { status?: number; uso?: UsoTokens; respuestaId?: string | null } = {},
  ) {
    super(mensaje);
    this.name = "ErrorProveedor";
  }
}

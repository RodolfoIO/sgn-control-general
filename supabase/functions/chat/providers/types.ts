import type { z } from "zod";

export type Esfuerzo = "none" | "low" | "medium" | "high";

export interface LlamadaLLM<T extends z.ZodType> {
  agente: string;
  modelo: string;
  esfuerzo: Esfuerzo;
  sistema: string;
  entrada: string;
  esquema: T;
  maxTokensSalida: number;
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
  nombre: "openai" | "fake";
  generar<T extends z.ZodType>(
    llamada: LlamadaLLM<T>,
  ): Promise<ResultadoLLM<z.infer<T>>>;
}

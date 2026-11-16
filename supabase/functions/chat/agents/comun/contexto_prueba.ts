// Utilidades SOLO para pruebas de nodos: un ContextoNodo falso con el proveedor fake.
// No lo importa código de producción.

import type { z } from "zod";
import { CONFIG_POR_DEFECTO } from "../../config.ts";
import type { ContextoNodo, EstadoFlujo } from "../../flujo/types.ts";
import { estadoInicial } from "../../flujo/types.ts";
import { crearProveedorFake, type Escenario, type ProveedorFake } from "../../providers/fake.ts";
import type { LlamadaLLM, LLMProvider, ResultadoLLM } from "../../providers/types.ts";

/** Llamada completa vista por el proveedor (el fake solo guarda agente, clave y entrada). */
export type LlamadaCompleta = Omit<LlamadaLLM<z.ZodType>, "esquema">;

export interface ContextoPrueba {
  ctx: ContextoNodo;
  fake: ProveedorFake;
  llamadas: LlamadaCompleta[];
  consultasRpc: { dominio: string; sql: string }[];
}

/** Contexto con fake (escenarios inline), RPC y bitácora triviales y la config por defecto. */
export function crearContextoPrueba(escenarios: Escenario[] = []): ContextoPrueba {
  const fake = crearProveedorFake({ escenarios });
  const llamadas: LlamadaCompleta[] = [];
  const consultasRpc: { dominio: string; sql: string }[] = [];
  const llm: LLMProvider = {
    nombre: "fake",
    generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>> {
      const { esquema: _esquema, ...resto } = llamada;
      llamadas.push(resto);
      return fake.generar(llamada);
    },
  };
  return {
    fake,
    llamadas,
    consultasRpc,
    ctx: {
      llm,
      rpc: {
        ejecutar(dominio, sql) {
          consultasRpc.push({ dominio, sql });
          return Promise.resolve([]);
        },
      },
      bitacora: { registrar: () => Promise.resolve() },
      config: CONFIG_POR_DEFECTO,
    },
  };
}

/** Estado inicial de prueba con una pregunta y, opcionalmente, campos sobrescritos. */
export function estadoPrueba(pregunta: string, extra: Partial<EstadoFlujo> = {}): EstadoFlujo {
  return {
    ...estadoInicial({ trace_id: "00000000-0000-4000-8000-000000000001", pregunta, historial: [] }),
    ...extra,
  };
}

/** Sobre válido de cualquier agente para escenarios inline. */
export function sobre(
  estado: "OK" | "FALTA_INFO" | "SIN_DATOS" | "ESCALAR",
  datos: unknown,
  mensaje = "mensaje",
  faltante: string | null = null,
) {
  return { estado, datos, mensaje, faltante };
}

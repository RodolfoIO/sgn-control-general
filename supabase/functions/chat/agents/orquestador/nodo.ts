// Nodo `orquestador` (tarea F3-B3).
// Propone el plan (dominios + requiere_analisis). NO lo valida contra el catálogo: eso lo hace
// la tabla de transiciones (F3-B4), que es la única que decide si se ejecutan dominios.
// Los errores del proveedor (ErrorProveedor) NO se capturan: el ejecutor reintenta o escala.

import { orquestadorSchema } from "../../contract.ts";
import type { SobreOrquestador } from "../../contract.ts";
import { describirCatalogoParaOrquestador } from "../../domains/catalogo.ts";
import type { EstadoFlujo, Nodo } from "../../flujo/types.ts";
import { entradaConversacion } from "../comun/entrada.ts";
import { PROMPT_ORQUESTADOR } from "./prompt.ts";

export const AGENTE_ORQUESTADOR = "orquestador";

/**
 * Prompt de sistema: instrucciones + catálogo. Ambos son estables, así que el prefijo es
 * idéntico en todas las llamadas (caché de prompts). La pregunta va solo en la entrada.
 */
export const SISTEMA_ORQUESTADOR = `${PROMPT_ORQUESTADOR}\n${describirCatalogoParaOrquestador()}\n`;

export const orquestador: Nodo = async (estado, ctx) => {
  const cfg = ctx.config.orquestador;
  const { salida } = await ctx.llm.generar({
    agente: AGENTE_ORQUESTADOR,
    modelo: cfg.modelo,
    esfuerzo: cfg.esfuerzo,
    maxTokensSalida: cfg.maxTokensSalida,
    sistema: SISTEMA_ORQUESTADOR,
    entrada: entradaConversacion(estado.pregunta, estado.historial),
    esquema: orquestadorSchema,
    claveEscenario: estado.pregunta,
  });
  return traducirSobre(salida);
};

/** Traduce el sobre del modelo al estado parcial del flujo. Exportada para pruebas. */
export function traducirSobre(s: SobreOrquestador): Partial<EstadoFlujo> {
  const parcial: Partial<EstadoFlujo> = {
    estado: s.estado,
    plan: { dominios: [...s.datos.dominios], requiere_analisis: s.datos.requiere_analisis },
    faltante: s.faltante,
  };
  if (s.estado !== "OK") {
    parcial.respuesta = s.mensaje;
    parcial.motivo = `orquestador:${s.estado}`;
  }
  return parcial;
}

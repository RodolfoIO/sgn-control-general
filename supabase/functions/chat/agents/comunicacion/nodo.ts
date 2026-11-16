// Nodo `comunicacion_entrada` (tarea F3-B2).
// Primer nodo del grafo: decide si la pregunta está en alcance, si falta información, o si
// puede seguir al orquestador. No consulta datos.
//
// Flujo:
//   1. Prefiltro determinista de temas denegados (sin modelo). Si corta → FUERA_DE_ALCANCE.
//   2. Llamada al modelo con el prompt estable (prompt.md + lista de temas) y la entrada
//      variable (historial breve + pregunta delimitada).
//   3. Traducción del sobre a un estado parcial del flujo.
// Los errores del proveedor (ErrorProveedor) NO se capturan: el ejecutor reintenta o escala.

import { comunicacionEntradaSchema } from "../../contract.ts";
import type { SobreComunicacionEntrada } from "../../contract.ts";
import type { EstadoFlujo, Nodo } from "../../flujo/types.ts";
import { describirTemasParaPrompt, detectarTemaDenegado } from "../../guards/temas-denegados.ts";
import { entradaConversacion } from "../comun/entrada.ts";
import { PROMPT_COMUNICACION } from "./prompt.ts";

export const AGENTE_COMUNICACION_ENTRADA = "comunicacion_entrada";

/**
 * Prompt de sistema completo. Se construye una sola vez al cargar el módulo y es idéntico en
 * todas las llamadas (lo estable primero → caché de prompts). La lista de temas va al final del
 * prompt porque prompt.md termina con el encabezado "Temas denegados".
 */
export const SISTEMA_COMUNICACION = `${PROMPT_COMUNICACION}\n${describirTemasParaPrompt()}\n`;

const FALTANTE_POR_DEFECTO = "una precisión sobre la pregunta";

export const comunicacionEntrada: Nodo = async (estado, ctx) => {
  const corte = detectarTemaDenegado(estado.pregunta);
  if (corte) {
    return {
      estado: "FUERA_DE_ALCANCE",
      respuesta: corte.respuesta,
      motivo: `tema_denegado:${corte.id}`,
    };
  }

  const cfg = ctx.config.comunicacion;
  const { salida } = await ctx.llm.generar({
    agente: AGENTE_COMUNICACION_ENTRADA,
    modelo: cfg.modelo,
    esfuerzo: cfg.esfuerzo,
    maxTokensSalida: cfg.maxTokensSalida,
    sistema: SISTEMA_COMUNICACION,
    entrada: entradaConversacion(estado.pregunta, estado.historial),
    esquema: comunicacionEntradaSchema,
    claveEscenario: estado.pregunta,
  });
  return traducirSobre(salida);
};

/** Traduce el sobre del modelo al estado parcial del flujo. Exportada para pruebas. */
export function traducirSobre(s: SobreComunicacionEntrada): Partial<EstadoFlujo> {
  // `en_alcance = false` manda sobre el estado: FUERA_DE_ALCANCE solo existe en la respuesta.
  if (!s.datos.en_alcance) {
    return {
      estado: "FUERA_DE_ALCANCE",
      respuesta: s.mensaje,
      motivo: s.datos.motivo || "fuera_de_alcance",
      faltante: null,
    };
  }
  switch (s.estado) {
    case "OK":
      return { estado: "OK" };
    case "FALTA_INFO":
      return {
        estado: "FALTA_INFO",
        faltante: s.faltante?.trim() || FALTANTE_POR_DEFECTO,
        respuesta: s.mensaje,
        motivo: s.datos.motivo,
      };
    case "ESCALAR":
      return {
        estado: "ESCALAR",
        faltante: s.faltante,
        respuesta: s.mensaje,
        motivo: s.datos.motivo || "comunicacion_escalar",
      };
    case "SIN_DATOS":
      // El prompt prohíbe SIN_DATOS (este agente no consulta datos). Si llega, es una salida
      // incoherente del modelo: se escala en lugar de afirmar que no hay datos.
      return {
        estado: "ESCALAR",
        faltante: null,
        respuesta: s.mensaje,
        motivo: "comunicacion_estado_incoherente:SIN_DATOS",
      };
  }
}

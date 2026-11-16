// Nodo `eco` de la Fase 2 (H1): repite la pregunta a través del proveedor del modelo.
// Es un Nodo puro: solo usa `ctx`. No captura ErrorProveedor (eso es del ejecutor).
// Se retira cuando el flujo real (F3-B4) lo sustituya.

import { ecoSchema } from "../../contract.ts";
import type { Nodo } from "../../flujo/types.ts";

export const SISTEMA_ECO = "Eres el agente de eco de SGN Control. Devuelve en `datos.eco` " +
  "exactamente el texto que recibes, sin cambios. Responde con el sobre JSON indicado.";

export const nodoEco: Nodo = async (estado, ctx) => {
  const cfg = ctx.config.comunicacion;
  const r = await ctx.llm.generar({
    agente: "eco",
    modelo: cfg.modelo,
    esfuerzo: cfg.esfuerzo,
    sistema: SISTEMA_ECO,
    entrada: estado.pregunta,
    esquema: ecoSchema,
    maxTokensSalida: cfg.maxTokensSalida,
    claveEscenario: estado.pregunta,
  });
  return { estado: "OK", respuesta: r.salida.datos.eco };
};

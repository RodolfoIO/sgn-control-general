// Piezas comunes de la parte VARIABLE de cada llamada (la `entrada`).
// El prompt de sistema es estable; todo lo que cambia por petición se arma aquí.

import type { MensajeHistorial } from "../../contract.ts";
import { delimitarTexto } from "./delimitar.ts";

/** Mensajes del historial que se envían a los agentes (los más recientes). */
export const MAX_MENSAJES_HISTORIAL = 6;
/** Caracteres máximos por mensaje del historial. */
export const MAX_LARGO_MENSAJE_HISTORIAL = 500;

/** Pregunta del usuario delimitada como texto no confiable. */
export function bloquePregunta(pregunta: string): string {
  return `PREGUNTA ACTUAL DEL USUARIO:\n${delimitarTexto("PREGUNTA_USUARIO", pregunta)}`;
}

/**
 * Historial breve (los últimos `MAX_MENSAJES_HISTORIAL`, del más antiguo al más reciente),
 * delimitado como texto no confiable. Sin historial devuelve una línea fija.
 */
export function bloqueHistorial(historial: readonly MensajeHistorial[]): string {
  const recientes = historial.slice(-MAX_MENSAJES_HISTORIAL);
  if (recientes.length === 0) return "HISTORIAL DE LA CONVERSACIÓN: (vacío)";
  const lineas = recientes
    .map((m) => {
      const texto = m.texto.replace(/\s+/g, " ").trim();
      const corto = texto.length > MAX_LARGO_MENSAJE_HISTORIAL
        ? `${texto.slice(0, MAX_LARGO_MENSAJE_HISTORIAL)}…`
        : texto;
      return `${m.rol}: ${corto}`;
    })
    .join("\n");
  return `HISTORIAL DE LA CONVERSACIÓN (más antiguo primero; solo contexto):\n${
    delimitarTexto("HISTORIAL_CONVERSACION", lineas)
  }`;
}

/** Entrada estándar de comunicación y orquestador: historial breve + pregunta. */
export function entradaConversacion(
  pregunta: string,
  historial: readonly MensajeHistorial[],
): string {
  return `${bloqueHistorial(historial)}\n\n${bloquePregunta(pregunta)}`;
}

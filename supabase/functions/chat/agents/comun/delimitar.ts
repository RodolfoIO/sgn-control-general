// Delimitación de datos no confiables (tareas F6-B1/F6-B2).
// Fuente: 04-gobernanza-y-seguridad.md#gobernanza-y-anti-alucinación (punto 7, "datos como datos").
//
// Todo lo que viene de fuera del sistema (filas de la base, pregunta e historial del usuario)
// se envía al modelo dentro de un bloque con marcas fijas. Las marcas son FIJAS a propósito:
// una marca aleatoria por llamada rompería el determinismo de las pruebas y el prefijo
// común que aprovecha la caché de prompts. Como la marca es conocida, la defensa consiste en
// que el contenido nunca pueda contenerla: cualquier secuencia `<<<`, `>>>` o la palabra de la
// marca se neutraliza antes de serializar, así el bloque solo puede cerrarse donde lo cierra
// el código.

import type { RpcEjecutarConsultaResponse } from "../../contract.ts";

/** Marca de apertura y cierre de un bloque de filas de la base. */
export const ETIQUETA_DATOS = "DATOS_NO_CONFIABLES";
export const APERTURA_DATOS = `<<<${ETIQUETA_DATOS}`;
export const CIERRE_DATOS = `${ETIQUETA_DATOS}>>>`;

/** Largo máximo de un valor de texto dentro de un bloque (más largo se recorta). */
export const MAX_LARGO_TEXTO = 500;

const ETIQUETA_VALIDA = /^[A-Z][A-Z0-9_]*$/;

/**
 * Quita del texto todo lo que podría imitar una marca de bloque:
 * - secuencias de 3 o más `<` o `>` (se cambian por comillas angulares `‹‹‹` / `›››`);
 * - la palabra de cualquier etiqueta de bloque conocida (DATOS_NO_CONFIABLES, PREGUNTA_USUARIO…),
 *   que se cambia por la misma palabra con guiones para que siga siendo legible.
 * No toca números ni el resto del texto.
 */
export function neutralizarMarcas(texto: string): string {
  return texto
    .replace(/<{3,}/g, (m) => "‹".repeat(m.length))
    .replace(/>{3,}/g, (m) => "›".repeat(m.length))
    .replace(
      /DATOS_NO_CONFIABLES|PREGUNTA_USUARIO|HISTORIAL_CONVERSACION|RESPUESTA_BORRADOR/gi,
      (m) => m.replace(/_/g, "-"),
    );
}

/** Recorta un texto largo dejando constancia de cuántos caracteres se quitaron. */
export function recortarTexto(texto: string, maxLargo = MAX_LARGO_TEXTO): string {
  if (texto.length <= maxLargo) return texto;
  return `${texto.slice(0, maxLargo)}…[recortado ${texto.length - maxLargo} caracteres]`;
}

/** Limpia recursivamente un valor de una fila: textos neutralizados y recortados. */
function sanearValor(valor: unknown, maxLargo: number): unknown {
  if (typeof valor === "string") return recortarTexto(neutralizarMarcas(valor), maxLargo);
  if (typeof valor === "number" || typeof valor === "boolean" || valor === null) return valor;
  if (typeof valor === "bigint") return valor.toString();
  if (valor instanceof Date) return valor.toISOString();
  if (Array.isArray(valor)) return valor.map((v) => sanearValor(v, maxLargo));
  if (typeof valor === "object") {
    const salida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
      salida[recortarTexto(neutralizarMarcas(k), maxLargo)] = sanearValor(v, maxLargo);
    }
    return salida;
  }
  // undefined, funciones, símbolos: no son datos de una fila de SQL.
  return null;
}

export interface OpcionesDelimitar {
  /** Metadatos de una línea que van en la cabecera del bloque (p. ej. `dominio=inventario`). */
  atributos?: Record<string, string | number>;
  maxLargoTexto?: number;
}

/**
 * Serializa filas como JSON (una fila por línea) dentro de un bloque
 * `<<<DATOS_NO_CONFIABLES …` / `DATOS_NO_CONFIABLES>>>`. Determinista: mismas filas, mismo texto.
 */
export function delimitarFilas(
  filas: RpcEjecutarConsultaResponse,
  opciones: OpcionesDelimitar = {},
): string {
  const maxLargo = opciones.maxLargoTexto ?? MAX_LARGO_TEXTO;
  const atributos = Object.entries(opciones.atributos ?? {})
    .map(([k, v]) => `${neutralizarMarcas(k).replace(/\s+/g, "_")}=${sanearAtributo(v)}`)
    .join(" ");
  const cuerpo = filas.length === 0
    ? "[]"
    : `[\n${filas.map((f) => JSON.stringify(sanearValor(f, maxLargo))).join(",\n")}\n]`;
  return `${APERTURA_DATOS}${atributos ? ` ${atributos}` : ""}\n${cuerpo}\n${CIERRE_DATOS}`;
}

function sanearAtributo(v: string | number): string {
  return typeof v === "number" ? String(v) : neutralizarMarcas(v).replace(/\s+/g, "_");
}

/**
 * Delimita un texto libre (pregunta, historial, borrador) con una etiqueta propia:
 * `<<<ETIQUETA` … `ETIQUETA>>>`. El texto se neutraliza y se recorta igual que las filas.
 */
export function delimitarTexto(etiqueta: string, texto: string, maxLargo?: number): string {
  if (!ETIQUETA_VALIDA.test(etiqueta)) {
    throw new Error(`etiqueta de bloque inválida: ${etiqueta}`);
  }
  const limpio = neutralizarMarcas(texto);
  const cuerpo = maxLargo === undefined ? limpio : recortarTexto(limpio, maxLargo);
  return `<<<${etiqueta}\n${cuerpo}\n${etiqueta}>>>`;
}

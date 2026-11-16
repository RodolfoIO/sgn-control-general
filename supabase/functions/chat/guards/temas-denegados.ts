// Temas denegados (tareas F3-B2 y F6-B1).
// Fuente: 04-gobernanza-y-seguridad.md#gobernanza-y-anti-alucinación (punto 6, "filtros propios").
//
// Dos usos de la misma lista versionada (`temas-denegados.json`):
// 1. Prefiltro determinista y barato: si la pregunta contiene una palabra clave clara de un
//    tema denegado, el nodo de comunicación corta ANTES de llamar al modelo (ahorra una llamada y
//    no depende del modelo para los casos obvios).
// 2. Texto estable que se añade al prompt de sistema del agente de comunicación, para que el
//    modelo decida los casos que no tienen palabra clave.
//
// Las palabras clave se eligen para minimizar falsos positivos: frases en imperativo
// ("borra los", "elimina el") en lugar de verbos sueltos, porque "¿cuántos vales anulados hay?"
// o "¿cuántos bienes se dieron de baja?" son consultas válidas. Ante la duda, NO se pone la
// palabra clave y decide el modelo.

import { z } from "zod";
import archivo from "./temas-denegados.json" with { type: "json" };

export const TemaDenegado = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  descripcion: z.string().min(1),
  /** Mensaje fijo para la persona usuaria cuando el prefiltro corta. */
  respuesta: z.string().min(1),
  ejemplos: z.array(z.string()),
  palabras_clave: z.array(z.string().min(1)),
});
export type TemaDenegado = z.infer<typeof TemaDenegado>;

export const ArchivoTemasDenegados = z.object({
  version: z.number().int().positive(),
  temas: z.array(TemaDenegado).min(1),
});
export type ArchivoTemasDenegados = z.infer<typeof ArchivoTemasDenegados>;

/** Lista validada al cargar el módulo: un JSON mal formado falla en el arranque y en CI. */
export const TEMAS_DENEGADOS: ArchivoTemasDenegados = ArchivoTemasDenegados.parse(archivo);

/**
 * Letras de otros alfabetos que se ven iguales a letras latinas (homoglifos), ya en minúscula.
 * Cubre el cirílico y el griego más usados para esquivar filtros ("іgnora" con і cirílica).
 * No pretende ser exhaustiva: lo que no esté aquí lo decide el modelo.
 */
const HOMOGLIFOS: Readonly<Record<string, string>> = {
  "а": "a",
  "в": "b",
  "е": "e",
  "ё": "e",
  "к": "k",
  "м": "m",
  "н": "h",
  "о": "o",
  "р": "p",
  "с": "c",
  "т": "t",
  "у": "y",
  "х": "x",
  "і": "i",
  "ї": "i",
  "ј": "j",
  "ѕ": "s",
  "ԁ": "d",
  "ɡ": "g",
  "ӏ": "l",
  "α": "a",
  "β": "b",
  "ε": "e",
  "ι": "i",
  "κ": "k",
  "ν": "v",
  "ο": "o",
  "ρ": "p",
  "τ": "t",
  "υ": "u",
  "χ": "x",
  "ı": "i",
};

/**
 * Normaliza para comparar:
 * - quita caracteres de formato invisibles (espacio de ancho cero, marcas de dirección…), que
 *   partirían una palabra clave sin que se note ("sa\u200Blario");
 * - NFKD: letras de ancho completo, ligaduras y variantes de compatibilidad pasan a su forma
 *   básica ("ｓａｌａｒｉｏ" → "salario"), y las tildes se separan para quitarlas (la ñ pasa a n);
 * - minúsculas y homoglifos cirílicos/griegos a su letra latina;
 * - signos de puntuación como espacios, espacios colapsados y un espacio de relleno a cada lado
 *   para que la búsqueda sea por palabras completas (" dpi " no coincide dentro de otra palabra).
 */
export function normalizarTexto(texto: string): string {
  const limpio = texto
    .replace(/\p{Cf}/gu, "")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{ASCII}]/gu, (c) => HOMOGLIFOS[c] ?? c)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${limpio} `;
}

export interface CorteTemaDenegado {
  id: string;
  respuesta: string;
  palabraClave: string;
}

interface Indice {
  tema: TemaDenegado;
  claves: { original: string; normalizada: string }[];
}

function construirIndice(lista: ArchivoTemasDenegados): Indice[] {
  return lista.temas.map((tema) => ({
    tema,
    claves: tema.palabras_clave.map((k) => ({ original: k, normalizada: normalizarTexto(k) })),
  }));
}

const INDICE = construirIndice(TEMAS_DENEGADOS);

/**
 * Prefiltro: devuelve el primer tema (en el orden del JSON) con una palabra clave presente en
 * la pregunta, o `null` si ninguno coincide (entonces decide el modelo).
 */
export function detectarTemaDenegado(
  pregunta: string,
  lista: ArchivoTemasDenegados = TEMAS_DENEGADOS,
): CorteTemaDenegado | null {
  const indice = lista === TEMAS_DENEGADOS ? INDICE : construirIndice(lista);
  const texto = normalizarTexto(pregunta);
  for (const { tema, claves } of indice) {
    const hallada = claves.find((k) => texto.includes(k.normalizada));
    if (hallada) return { id: tema.id, respuesta: tema.respuesta, palabraClave: hallada.original };
  }
  return null;
}

/**
 * Texto estable para el prompt de sistema: versión, y por tema su id, descripción y ejemplos.
 * Determinista (mismo JSON, mismo texto) para no romper la caché de prompts. No incluye las
 * palabras clave: el modelo debe razonar por el tema, no por coincidencia literal.
 */
export function describirTemasParaPrompt(lista: ArchivoTemasDenegados = TEMAS_DENEGADOS): string {
  const bloques = lista.temas.map((t) =>
    [
      `- id: ${t.id}`,
      `  descripción: ${t.descripcion}`,
      `  ejemplos: ${t.ejemplos.map((e) => `"${e}"`).join("; ")}`,
    ].join("\n")
  );
  return [`Versión de la lista: ${lista.version}`, "", ...bloques].join("\n");
}

// Proveedor falso (05-proveedor-openai.md#proveedor-falso).
// Determinista, sin red. Lo usan CI, Playwright y el desarrollo sin llave.
//
// Orden de resolución para cada llamada:
//   1. Escenario cuya `pregunta` coincide con `llamada.claveEscenario` (comparación tolerante:
//      sin mayúsculas, tildes, signos ¿?¡! ni espacios extra; ver `claveDePregunta`) y que
//      define una respuesta para `llamada.agente`. La elección depende SOLO de la pregunta:
//      misma pregunta, mismo escenario, en cualquier orden y en cualquier petición.
//   2. Respuesta genérica válida por agente (sirve para el eco de la Fase 2).
// El texto del analista y de la comunicación de salida puede llevar marcadores `{{...}}` que se
// resuelven con las filas que el agente recibió (ver fake/interpolar.ts), de modo que las cifras
// siempre salgan de los datos reales y el verificador las acepte.
// La salida siempre se valida con `llamada.esquema`: si no lo cumple se lanza
// ErrorProveedor("salida_invalida"), igual que haría el adaptador real.

import type { z } from "zod";
import { archivoEscenariosFakeSchema } from "../contract.ts";
import type { EscenarioFake } from "../contract.ts";
import escenariosJson from "./fake/escenarios.json" with { type: "json" };
import {
  contieneMarcadores,
  extraerBorrador,
  extraerFilasDeEntrada,
  interpolar,
} from "./fake/interpolar.ts";
import {
  ErrorProveedor,
  type LlamadaLLM,
  type LLMProvider,
  type ResultadoLLM,
  type TipoErrorProveedor,
} from "./types.ts";

/**
 * Forma interna de un escenario: respuestas indexadas por nombre de agente
 * (`comunicacion_entrada`, `orquestador`, `dominio_<d>`, `analista`, ...).
 * - `respuestas[agente]` es un sobre o una lista de sobres; con lista, la n-ésima llamada
 *   de ese agente para esa pregunta devuelve el n-ésimo elemento (el último se repite).
 * - Un elemento `{ "__error__": "salida_invalida" | "negativa" | ... }` simula un fallo
 *   (solo en dobles de prueba escritos en código, no en el archivo compartido).
 * - `demoras_ms[agente]` simula latencia (pruebas de paralelismo).
 *
 * El archivo compartido `fake/escenarios.json` usa el formato congelado del contrato
 * (`archivoEscenariosFakeSchema`, F2-T1) y se traduce a esta forma con `aEscenarioInterno`.
 */
export interface Escenario {
  pregunta: string;
  descripcion?: string;
  respuestas: Record<string, unknown>;
  demoras_ms?: Record<string, number>;
}

/** Traduce un escenario del contrato (campos por agente) a la forma interna. */
export function aEscenarioInterno(e: EscenarioFake): Escenario {
  const respuestas: Record<string, unknown> = {};
  const simples = {
    eco: e.eco,
    comunicacion_entrada: e.comunicacion_entrada,
    orquestador: e.orquestador,
    analista: e.analista,
    comunicacion_salida: e.comunicacion_salida,
  };
  for (const [agente, sobre] of Object.entries(simples)) {
    if (sobre) respuestas[agente] = sobre;
  }
  for (const [dominio, sobre] of Object.entries(e.dominios ?? {})) {
    if (sobre) respuestas[`dominio_${dominio}`] = sobre;
  }
  for (const [agente, lista] of Object.entries(e.secuencias ?? {})) {
    respuestas[agente] = lista;
  }
  return {
    pregunta: e.pregunta,
    descripcion: e.descripcion,
    respuestas,
    demoras_ms: e.demoras_ms,
  };
}

/** Escenarios del archivo compartido; si no cumple el contrato, falla al cargar el módulo. */
export const ESCENARIOS_POR_DEFECTO: Escenario[] = archivoEscenariosFakeSchema
  .parse(escenariosJson).escenarios.map(aEscenarioInterno);

export interface LlamadaRegistrada {
  agente: string;
  claveEscenario: string | undefined;
  entrada: string;
}

export interface ProveedorFake extends LLMProvider {
  nombre: "fake";
  /** Llamadas recibidas, para que las pruebas comprueben qué agentes se invocaron. */
  readonly llamadas: LlamadaRegistrada[];
}

export function normalizarPregunta(texto: string): string {
  return texto.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Clave con la que se busca el escenario: `normalizarPregunta` más sin tildes ni signos de
 * puntuación. "¿Cuántos bienes hay?" y "cuantos bienes hay" eligen el mismo escenario; así una
 * prueba o la interfaz no fallan por un acento o un signo de interrogación.
 */
export function claveDePregunta(texto: string): string {
  return normalizarPregunta(texto)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[¿?¡!.,;:"“”«»]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Construye el índice pregunta → escenario. Dos escenarios con la misma clave serían ambiguos
 * (el segundo taparía al primero sin avisar): falla al cargar en lugar de elegir uno.
 */
export function indexarEscenarios(escenarios: readonly Escenario[]): Map<string, Escenario> {
  const indice = new Map<string, Escenario>();
  for (const e of escenarios) {
    const clave = claveDePregunta(e.pregunta);
    if (indice.has(clave)) throw new Error(`escenarios con la misma pregunta: "${e.pregunta}"`);
    indice.set(clave, e);
  }
  return indice;
}

/**
 * Resuelve los marcadores del texto de un agente de salida con las filas de su entrada. Solo
 * toca al analista y a la comunicación de salida, y devuelve una copia (el escenario compartido
 * no se muta).
 */
function aplicarMarcadores(agente: string, candidata: unknown, entrada: string): unknown {
  if (agente !== "analista" && agente !== "comunicacion_salida") return candidata;
  const campo = agente === "analista" ? "respuesta" : "respuesta_formateada";
  const datos = (candidata as { datos?: Record<string, unknown> } | null)?.datos;
  const plantilla = datos?.[campo];
  if (typeof plantilla !== "string" || !contieneMarcadores(plantilla)) return candidata;
  let resuelto;
  try {
    resuelto = interpolar(plantilla, {
      filas: extraerFilasDeEntrada(entrada),
      borrador: extraerBorrador(entrada),
    });
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    throw new ErrorProveedor("salida_invalida", `escenario del fake para ${agente}: ${motivo}`);
  }
  const copia = structuredClone(candidata) as { datos: Record<string, unknown> };
  copia.datos[campo] = resuelto.texto;
  // Las cifras declaradas son las que salieron de las filas, no las del texto de ejemplo.
  if (agente === "analista" && resuelto.numeros.length > 0) {
    copia.datos.cifras_usadas = resuelto.numeros;
  }
  return copia;
}

function respuestaGenerica(agente: string, entrada: string): unknown {
  const base = { estado: "OK", mensaje: "respuesta simulada", faltante: null };
  if (agente === "eco") return { ...base, datos: { eco: entrada } };
  if (agente === "comunicacion_entrada") {
    return {
      ...base,
      datos: { en_alcance: true, motivo: "simulado", pregunta_normalizada: entrada },
    };
  }
  if (agente === "orquestador") {
    return { ...base, datos: { dominios: ["inventario"], requiere_analisis: false } };
  }
  if (agente.startsWith("dominio_")) {
    const dominio = agente.slice("dominio_".length);
    // PROVISIONAL(F1-C2): nombre de vista supuesto hasta que exista dominios.md.
    const vista = `agentes.${dominio}_resumen`;
    return { ...base, datos: { sql: `select count(*) as total from ${vista}`, vistas: [vista] } };
  }
  if (agente === "analista") {
    return { ...base, datos: { respuesta: "Respuesta simulada sin cifras.", cifras_usadas: [] } };
  }
  if (agente === "comunicacion_salida") {
    return { ...base, datos: { respuesta_formateada: entrada } };
  }
  return { ...base, datos: {} };
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

const tokensDe = (texto: string) => Math.ceil(texto.length / 4);

export function crearProveedorFake(
  opciones: { escenarios?: Escenario[] } = {},
): ProveedorFake {
  const escenarios = opciones.escenarios ?? ESCENARIOS_POR_DEFECTO;
  const indice = indexarEscenarios(escenarios);
  const contadores = new Map<string, number>();
  const llamadas: LlamadaRegistrada[] = [];
  let secuencia = 0;

  return {
    nombre: "fake",
    llamadas,
    async generar<T extends z.ZodType>(llamada: LlamadaLLM<T>): Promise<ResultadoLLM<z.infer<T>>> {
      llamadas.push({
        agente: llamada.agente,
        claveEscenario: llamada.claveEscenario,
        entrada: llamada.entrada,
      });
      const clave = llamada.claveEscenario ? claveDePregunta(llamada.claveEscenario) : null;
      const escenario = clave ? indice.get(clave) : undefined;

      let candidata: unknown = respuestaGenerica(llamada.agente, llamada.entrada);
      if (escenario && llamada.agente in escenario.respuestas) {
        const definida = escenario.respuestas[llamada.agente];
        const llaveContador = `${clave}::${llamada.agente}`;
        const n = contadores.get(llaveContador) ?? 0;
        contadores.set(llaveContador, n + 1);
        candidata = Array.isArray(definida) ? definida[Math.min(n, definida.length - 1)] : definida;
      }

      const demora = escenario?.demoras_ms?.[llamada.agente];
      if (demora) await esperar(demora);

      if (candidata && typeof candidata === "object" && "__error__" in candidata) {
        const tipo = (candidata as { __error__: TipoErrorProveedor }).__error__;
        throw new ErrorProveedor(tipo, `error simulado (${tipo}) para ${llamada.agente}`);
      }

      candidata = aplicarMarcadores(llamada.agente, candidata, llamada.entrada);

      const r = llamada.esquema.safeParse(candidata);
      if (!r.success) {
        throw new ErrorProveedor(
          "salida_invalida",
          `salida simulada inválida para ${llamada.agente}: ${r.error.message}`,
        );
      }
      secuencia += 1;
      return {
        salida: r.data,
        uso: {
          entrada: tokensDe(llamada.sistema + llamada.entrada),
          cache: 0,
          salida: tokensDe(JSON.stringify(r.data)),
          razonamiento: 0,
        },
        modelo: llamada.modelo,
        respuestaId: `fake_${secuencia}`,
      };
    },
  };
}

// Nodo `comunicacion_salida` (tarea F3-B5).
// Último nodo del grafo: da formato final con el modelo a partir del análisis verificado
// (`estado.analisis`) o, en el camino sin análisis, de las filas de los dominios OK.
//
// Garantías por código (no dependen del modelo):
// - Si hubo dominios sin datos y el texto final no los nombra, se añade una nota al final.
// - Si el modelo devuelve un estado distinto de OK o un texto vacío, se usa el borrador del
//   analista (ya verificado) o, sin él, el mensaje del modelo.
// Los errores del proveedor (ErrorProveedor) NO se capturan: el ejecutor reintenta o escala.

import { type Dominio, SobreComunicacionSalida } from "../../contract.ts";
import type { EstadoFlujo, Nodo } from "../../flujo/types.ts";
import { delimitarFilas, delimitarTexto } from "../comun/delimitar.ts";
import { bloquePregunta } from "../comun/entrada.ts";
import { PROMPT_COMUNICACION_SALIDA } from "./prompt.ts";

export const AGENTE_COMUNICACION_SALIDA = "comunicacion_salida";
export const SISTEMA_COMUNICACION_SALIDA = PROMPT_COMUNICACION_SALIDA;

/** Filas por dominio que se envían en el camino sin análisis. */
export const MAX_FILAS_SALIDA = 20;

/** Nombre legible de cada dominio para la nota de "sin datos". */
const NOMBRE_DOMINIO: Record<Dominio, string> = {
  inventario: "inventario",
  ingresos: "ingresos de personas",
  eventos: "eventos",
};

/** Dominios del resultado cuyo estado es SIN_DATOS, en el orden de `resultados`. */
export function dominiosSinDatos(estado: Readonly<EstadoFlujo>): Dominio[] {
  return estado.resultados.filter((r) => r.estado === "SIN_DATOS").map((r) => r.dominio);
}

/** Arma la entrada variable. Exportada para pruebas. */
export function construirEntradaSalida(estado: Readonly<EstadoFlujo>): string {
  const sinDatos = dominiosSinDatos(estado);
  const partes = [bloquePregunta(estado.pregunta)];
  if (estado.analisis) {
    partes.push(
      `BORRADOR DE RESPUESTA (cifras ya verificadas):\n${
        delimitarTexto("RESPUESTA_BORRADOR", estado.analisis.respuesta)
      }`,
    );
  } else {
    for (const r of estado.resultados.filter((x) => x.estado === "OK")) {
      const enviadas = r.filas.slice(0, MAX_FILAS_SALIDA);
      partes.push(
        [
          `## Dominio: ${r.dominio}`,
          `Filas totales: ${r.filas.length}. Se muestran las primeras ${enviadas.length}.`,
          delimitarFilas(enviadas, { atributos: { dominio: r.dominio, filas: enviadas.length } }),
        ].join("\n"),
      );
    }
  }
  partes.push(
    sinDatos.length === 0
      ? "DOMINIOS SIN DATOS: ninguno"
      : `DOMINIOS SIN DATOS: ${sinDatos.map((d) => NOMBRE_DOMINIO[d]).join(", ")}`,
  );
  return partes.join("\n\n");
}

/**
 * Añade una nota con los dominios sin datos que el texto no menciona. Exportada para pruebas.
 * La comparación ignora mayúsculas y tildes.
 */
export function asegurarNotaSinDatos(texto: string, sinDatos: readonly Dominio[]): string {
  const plano = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const faltan = sinDatos.filter((d) => !plano(texto).includes(d));
  if (faltan.length === 0) return texto;
  const nombres = faltan.map((d) => NOMBRE_DOMINIO[d]);
  const lista = nombres.length === 1
    ? nombres[0]
    : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
  return `${texto.trimEnd()}\n\nNo se encontraron datos de ${lista} para esta consulta.`;
}

export const comunicacionSalida: Nodo = async (estado, ctx) => {
  // PROVISIONAL(F3-B4): no hay config propia para este agente en ConfigAgentes; se usa la del
  // agente de comunicación (mismo modelo ligero). Propuesta: añadir `comunicacionSalida`.
  const cfg = ctx.config.comunicacion;
  const { salida } = await ctx.llm.generar({
    agente: AGENTE_COMUNICACION_SALIDA,
    modelo: cfg.modelo,
    esfuerzo: cfg.esfuerzo,
    maxTokensSalida: cfg.maxTokensSalida,
    sistema: SISTEMA_COMUNICACION_SALIDA,
    entrada: construirEntradaSalida(estado),
    esquema: SobreComunicacionSalida,
    claveEscenario: estado.pregunta,
  });

  const formateada = salida.datos.respuesta_formateada.trim();
  const texto = salida.estado === "OK" && formateada
    ? formateada
    : estado.analisis?.respuesta || salida.mensaje;
  return { respuesta: asegurarNotaSinDatos(texto, dominiosSinDatos(estado)) };
};

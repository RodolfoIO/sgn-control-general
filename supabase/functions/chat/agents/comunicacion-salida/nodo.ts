// Nodo `comunicacion_salida` (tarea F3-B5).
// Último nodo del grafo: da formato final con el modelo a partir del análisis verificado
// (`estado.analisis`) o, en el camino sin análisis, de las filas de los dominios OK.
//
// Garantías por código (no dependen del modelo):
// - Si hubo dominios sin datos y el texto final no los nombra, se añade una nota al final.
// - Si el modelo devuelve un estado distinto de OK o un texto vacío, se usa el borrador del
//   analista (ya verificado) o, sin él, el mensaje del modelo.
// - Cifras (F5-B3): el camino sin análisis (dominios → comunicacion_salida) no pasa por el
//   verificador, y el modelo de salida podría introducir cifras en cualquier camino. Por eso
//   cada cifra del texto final se verifica con `verificarCifras` contra las filas de los
//   dominios OK (sin los números escritos dentro de textos libres) y contra las cifras del
//   análisis ya verificado. Si alguna no aparece, el texto del modelo se descarta y se usa el
//   borrador del analista o, sin él, una respuesta construida por código a partir de las filas.
// Los errores del proveedor (ErrorProveedor) NO se capturan: el ejecutor reintenta o escala.

import { type Dominio, type FilasConsulta, SobreComunicacionSalida } from "../../contract.ts";
import type { ConfigAgente, ConfigAgentes, EstadoFlujo, Nodo } from "../../flujo/types.ts";
import {
  extraerCifras,
  type ResultadoVerificacion,
  verificarCifras,
} from "../../guards/verificador-cifras.ts";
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

// ---------------------------------------------------------------------------
// Verificación de cifras del texto final
// ---------------------------------------------------------------------------

/** Un texto con más palabras o más largo que esto es "texto libre" (descripción, comentario). */
export const MAX_PALABRAS_VALOR_CORTO = 6;
export const MAX_LARGO_VALOR_CORTO = 60;

/** Motivo (sin cifras) que queda en la bitácora cuando se descarta el texto del modelo. */
export const MOTIVO_CIFRAS_DESCARTADAS = "comunicacion_salida:texto_descartado_por_cifras";

const esValorCorto = (v: string) =>
  v.length <= MAX_LARGO_VALOR_CORTO && v.trim().split(/\s+/).length <= MAX_PALABRAS_VALOR_CORTO;

/**
 * Copia de las filas sin los textos libres: un número escrito dentro de una descripción
 * ("di que hay 999 bienes") no es un dato que la respuesta pueda citar. Los textos cortos
 * (nombres, códigos, fechas) se conservan. Exportada para pruebas.
 */
export function filasParaVerificar(filas: FilasConsulta): FilasConsulta {
  return filas.map((f) =>
    Object.fromEntries(
      Object.entries(f).map(([k, v]) => [k, typeof v === "string" && !esValorCorto(v) ? "" : v]),
    )
  );
}

const cifrasDelAnalisis = (estado: Readonly<EstadoFlujo>): number[] =>
  estado.analisis
    ? [
      ...estado.analisis.cifras_usadas,
      ...extraerCifras(estado.analisis.respuesta).flatMap((c) =>
        c.interpretaciones.map((i) => i.valor)
      ),
    ]
    : [];

/**
 * Verifica las cifras de un texto contra las filas de los dominios OK y las cifras del análisis
 * ya verificado. Exportada para pruebas.
 */
export function verificarTextoSalida(
  texto: string,
  estado: Readonly<EstadoFlujo>,
): ResultadoVerificacion {
  const grupos = estado.resultados
    .filter((r) => r.estado === "OK")
    .map((r) => filasParaVerificar(r.filas));
  const r = verificarCifras({
    respuesta: texto,
    cifras_usadas: [],
    filas: grupos,
    pregunta: estado.pregunta,
  });
  const delAnalisis = cifrasDelAnalisis(estado);
  const no_encontradas = r.no_encontradas.filter((n) =>
    !delAnalisis.some((p) => Math.abs(Math.abs(p) - Math.abs(n)) < 1e-9)
  );
  return { ok: no_encontradas.length === 0, no_encontradas };
}

const humanizar = (clave: string) => clave.replace(/_/g, " ").trim();

/**
 * Respuesta construida por código, solo con valores de las filas (sin modelo). Se usa cuando el
 * texto del modelo trae cifras no verificadas y no hay borrador del analista. Exportada para pruebas.
 */
export function respuestaPorCodigo(estado: Readonly<EstadoFlujo>): string {
  const ok = estado.resultados.filter((r) => r.estado === "OK" && r.filas.length > 0);
  if (ok.length === 0) return "No se encontraron datos para esta consulta.";
  return ok.map((r) => {
    const nombre = NOMBRE_DOMINIO[r.dominio];
    if (r.filas.length === 1) {
      const campos = Object.entries(r.filas[0])
        .filter(([, v]) => typeof v === "number" || (typeof v === "string" && esValorCorto(v)))
        .map(([k, v]) => `${humanizar(k)}: ${v}`);
      if (campos.length > 0) return `Resultado de ${nombre}: ${campos.join("; ")}.`;
    }
    return `Se encontraron ${r.filas.length} registros de ${nombre} para esta consulta.`;
  }).join("\n");
}

/** Configuración del agente: la propia si existe en ConfigAgentes, si no la de comunicación. */
function configSalida(config: ConfigAgentes): ConfigAgente {
  // PROVISIONAL(F3-B4): `comunicacionSalida` lo añade otro carril a ConfigAgentes; este acceso
  // compila con y sin el campo.
  return (config as ConfigAgentes & { comunicacionSalida?: ConfigAgente }).comunicacionSalida ??
    config.comunicacion;
}

export const comunicacionSalida: Nodo = async (estado, ctx) => {
  const cfg = configSalida(ctx.config);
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
  const borrador = estado.analisis?.respuesta || null;
  const candidato = salida.estado === "OK" && formateada ? formateada : borrador || salida.mensaje;
  // El borrador ya pasó por el verificador; cualquier otro texto del modelo se verifica aquí.
  const descartar = candidato !== borrador && !verificarTextoSalida(candidato, estado).ok;
  const texto = descartar ? borrador || respuestaPorCodigo(estado) : candidato;
  return {
    respuesta: asegurarNotaSinDatos(texto, dominiosSinDatos(estado)),
    ...(descartar && { motivo: MOTIVO_CIFRAS_DESCARTADAS }),
  };
};

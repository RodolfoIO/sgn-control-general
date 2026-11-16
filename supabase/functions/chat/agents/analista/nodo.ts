// Nodo `analista` (tarea F5-B2).
// Interpreta las filas de los dominios con estado OK y redacta { respuesta, cifras_usadas }.
// El verificador de cifras (F5-B3) va después; el ciclo verificador → analista lo decide la
// tabla de transiciones, no este nodo.
// Los errores del proveedor (ErrorProveedor) NO se capturan: el ejecutor reintenta o escala.

import { analistaSchema } from "../../contract.ts";
import type { EstadoFlujo, Nodo, ResultadoDominio } from "../../flujo/types.ts";
import { delimitarFilas, neutralizarMarcas } from "../comun/delimitar.ts";
import { bloquePregunta } from "../comun/entrada.ts";
import { PROMPT_ANALISTA } from "./prompt.ts";

export const AGENTE_ANALISTA = "analista";

/** El prompt del analista no lleva catálogo ni datos: es idéntico en todas las llamadas. */
export const SISTEMA_ANALISTA = PROMPT_ANALISTA;

/**
 * Reparte un límite total de filas entre varios dominios de forma justa: ningún dominio recibe
 * más de lo que tiene, y lo que un dominio pequeño no usa se reparte entre los demás.
 * Devuelve cuántas filas se envían de cada dominio, en el mismo orden.
 */
export function repartirLimite(tamanos: readonly number[], limite: number): number[] {
  const asignado = tamanos.map(() => 0);
  let restante = Math.max(0, Math.floor(limite));
  // Del más pequeño al más grande: los pequeños se llenan completos y ceden el sobrante.
  const orden = tamanos.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t || a.i - b.i);
  orden.forEach(({ t, i }, k) => {
    const cuota = Math.floor(restante / (orden.length - k));
    asignado[i] = Math.min(t, cuota);
    restante -= asignado[i];
  });
  return asignado;
}

/** Arma la entrada variable del analista. Exportada para pruebas. */
export function construirEntradaAnalista(
  estado: Readonly<EstadoFlujo>,
  maxFilas: number,
): string {
  const ok = estado.resultados.filter((r) => r.estado === "OK");
  const sinDatos = estado.resultados.filter((r) => r.estado !== "OK");
  const cuotas = repartirLimite(ok.map((r) => r.filas.length), maxFilas);

  const partes: string[] = [bloquePregunta(estado.pregunta)];

  partes.push(
    sinDatos.length === 0
      ? "DOMINIOS SIN DATOS: ninguno"
      : `DOMINIOS SIN DATOS: ${sinDatos.map((r) => `${r.dominio} (${r.estado})`).join(", ")}`,
  );

  ok.forEach((r, i) => partes.push(bloqueDominio(r, cuotas[i])));

  // En una regeneración el verificador deja el análisis anterior en el estado y las cifras
  // rechazadas en `verificacion.no_encontradas` (números, no texto del modelo: no hay nada
  // que neutralizar). Se avisa al modelo para que corrija.
  if (estado.analisis) {
    const cifras = estado.analisis.cifras_usadas.join(", ") || "(ninguna)";
    const rechazadas = estado.verificacion?.ok === false &&
        estado.verificacion.no_encontradas.length > 0
      ? ` Cifras que no aparecen en las filas: ${estado.verificacion.no_encontradas.join(", ")}.`
      : "";
    partes.push(
      "AVISO DE SEGUNDO INTENTO: tu respuesta anterior fue rechazada por el verificador de " +
        `cifras (cifras declaradas: ${cifras}).${rechazadas} Usa solo cifras presentes en las ` +
        "filas o derivadas con una operación declarada.",
    );
  }
  return partes.join("\n\n");
}

function bloqueDominio(r: ResultadoDominio, cuota: number): string {
  const total = r.filas.length;
  const enviadas = r.filas.slice(0, cuota);
  const lineas = [
    `## Dominio: ${r.dominio}`,
    `Consulta ejecutada: ${r.sql ? neutralizarMarcas(r.sql.replace(/\s+/g, " ").trim()) : "(n/d)"}`,
    `Filas totales: ${total}.`,
  ];
  if (enviadas.length < total) {
    lineas.push(
      `AVISO DE RECORTE: se envían solo las primeras ${enviadas.length} de ${total} filas. ` +
        "No calcules totales ni promedios sobre las filas que no ves.",
    );
  }
  lineas.push(
    delimitarFilas(enviadas, { atributos: { dominio: r.dominio, filas: enviadas.length } }),
  );
  return lineas.join("\n");
}

export const analista: Nodo = async (estado, ctx) => {
  const ok = estado.resultados.filter((r) => r.estado === "OK");
  if (ok.length === 0) {
    // La tabla de transiciones no debería llegar aquí sin dominios OK. Si llega, no se llama
    // al modelo: sin filas no hay nada que analizar y nunca se inventan cifras.
    return { estado: "SIN_DATOS", analisis: null, motivo: "analista_sin_resultados_ok" };
  }

  const cfg = ctx.config.analista;
  const { salida } = await ctx.llm.generar({
    agente: AGENTE_ANALISTA,
    modelo: cfg.modelo,
    esfuerzo: cfg.esfuerzo,
    maxTokensSalida: cfg.maxTokensSalida,
    sistema: SISTEMA_ANALISTA,
    entrada: construirEntradaAnalista(estado, ctx.config.limites.maxFilasAnalista),
    esquema: analistaSchema,
    claveEscenario: estado.pregunta,
  });

  if (salida.estado === "OK") {
    return {
      estado: "OK",
      analisis: {
        respuesta: salida.datos.respuesta,
        cifras_usadas: [...salida.datos.cifras_usadas],
      },
    };
  }
  // SIN_DATOS, FALTA_INFO o ESCALAR: no hay análisis que verificar; el mensaje es la respuesta.
  return {
    estado: salida.estado,
    analisis: null,
    faltante: salida.estado === "FALTA_INFO" ? salida.faltante : null,
    respuesta: salida.mensaje,
    motivo: `analista:${salida.estado}`,
  };
};

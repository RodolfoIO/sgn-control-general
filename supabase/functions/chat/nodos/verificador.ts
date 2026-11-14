// Nodo `verificador` (F5-B3, D-010): puro y sin LLM. Comprueba las cifras del análisis
// contra las filas de los dominios OK. NO decide si se regenera o se escala: deja la
// marca en `motivo` (prefijo estable) y la tabla de transiciones decide con
// `intentos.analista` y `limites.maxIntentosAnalista`.
//
// PROVISIONAL(F2-T1): se usa `motivo` con prefijo porque EstadoFlujo no tiene un campo
// de verificación; ver propuesta `verificacion` en el reporte de F3-B4/F5-B3.

import { verificarCifras } from "../guards/verificador-cifras.ts";
import type { EstadoFlujo, Nodo } from "../flujo/types.ts";

export const PREFIJO_CIFRAS_NO_ENCONTRADAS = "CIFRAS_NO_ENCONTRADAS";

/** Lo lee la transición `verificador`. */
export const verificacionFallida = (e: Readonly<EstadoFlujo>): boolean =>
  e.motivo?.startsWith(PREFIJO_CIFRAS_NO_ENCONTRADAS) ?? false;

export const nodoVerificador: Nodo = (estado) => {
  const analisis = estado.analisis;
  if (!analisis) {
    return Promise.resolve({
      motivo: `${PREFIJO_CIFRAS_NO_ENCONTRADAS}: no hay análisis que verificar`,
      respuesta: null,
    });
  }
  const r = verificarCifras({
    respuesta: analisis.respuesta,
    cifras_usadas: analisis.cifras_usadas,
    filas: estado.resultados.filter((x) => x.estado === "OK").map((x) => x.filas),
    pregunta: estado.pregunta,
  });
  // `respuesta: null` al fallar: ningún texto con cifras inventadas puede llegar a `fin`.
  return Promise.resolve(
    r.ok ? { motivo: null } : {
      motivo: `${PREFIJO_CIFRAS_NO_ENCONTRADAS}: ${r.no_encontradas.join(", ")}`,
      respuesta: null,
    },
  );
};

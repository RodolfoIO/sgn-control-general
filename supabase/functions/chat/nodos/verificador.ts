// Nodo `verificador` (F5-B3, D-010): puro y sin LLM. Comprueba las cifras del análisis
// contra las filas de los dominios OK. NO decide si se regenera o se escala: deja el
// resultado en `verificacion` y la tabla de transiciones decide con `verificacion.ok`,
// `intentos.analista` y `limites.maxIntentosAnalista`.
//
// `motivo` sigue llevando un texto legible para la bitácora y el aviso de ESCALAR, pero
// ya nadie lo interpreta: la decisión se toma solo con `verificacion`.
// El campo `verificacion` es una extensión del carril B sobre el contrato congelado (D-013).

import { verificarCifras } from "../guards/verificador-cifras.ts";
import type { EstadoFlujo, Nodo } from "../flujo/types.ts";

export const MOTIVO_CIFRAS_NO_ENCONTRADAS = "verificador: cifras no encontradas en las filas";
export const MOTIVO_SIN_ANALISIS = "verificador: no hay análisis que verificar";

/** Lo lee la transición `verificador`. `null` (no ha corrido) no es un fallo. */
export const verificacionFallida = (e: Readonly<EstadoFlujo>): boolean =>
  e.verificacion?.ok === false;

export const nodoVerificador: Nodo = (estado) => {
  const analisis = estado.analisis;
  if (!analisis) {
    return Promise.resolve({
      verificacion: { ok: false, no_encontradas: [] },
      motivo: MOTIVO_SIN_ANALISIS,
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
    r.ok ? { verificacion: { ok: true, no_encontradas: [] }, motivo: null } : {
      verificacion: { ok: false, no_encontradas: [...r.no_encontradas] },
      motivo: `${MOTIVO_CIFRAS_NO_ENCONTRADAS}: ${r.no_encontradas.join(", ")}`,
      respuesta: null,
    },
  );
};

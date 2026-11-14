// Nodo `verificador` (D-010): puro y sin LLM. NO decide si se regenera o se escala:
// deja la marca en `motivo` (prefijo estable) y la tabla de transiciones decide.
//
// PROVISIONAL(F5-B3): versión mínima (solo comprueba `cifras_usadas` literales en las
// filas). F5-B3 la sustituye por guards/verificador-cifras.ts.

import type { EstadoFlujo, Nodo } from "../flujo/types.ts";

export const PREFIJO_CIFRAS_NO_ENCONTRADAS = "CIFRAS_NO_ENCONTRADAS";

/** Lo lee la transición `verificador`. */
export const verificacionFallida = (e: Readonly<EstadoFlujo>): boolean =>
  e.motivo?.startsWith(PREFIJO_CIFRAS_NO_ENCONTRADAS) ?? false;

export const nodoVerificador: Nodo = (estado) => {
  const valores = estado.resultados.filter((r) => r.estado === "OK")
    .flatMap((r) => r.filas.flatMap((f) => Object.values(f)));
  const faltan = (estado.analisis?.cifras_usadas ?? [NaN]).filter((n) => !valores.includes(n));
  return Promise.resolve(
    faltan.length === 0
      ? { motivo: null }
      : { motivo: `${PREFIJO_CIFRAS_NO_ENCONTRADAS}: ${faltan.join(", ")}`, respuesta: null },
  );
};

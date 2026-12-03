// Registrador por consola: una línea JSON por fila, ya enmascarada. Es el modo por
// defecto del código (`BITACORA_MODO=consola`) y el respaldo del registrador por RPC
// cuando la base falla.

import type { RegistroEjecucion } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { enmascararFila } from "./enmascarar.ts";

export type Escritor = (linea: string) => void;

export function crearRegistradorConsola(
  escribir: Escritor = (linea) => console.log(linea),
): Registrador {
  return {
    registrar(fila: RegistroEjecucion) {
      escribir(JSON.stringify({ tipo: "bitacora_agente", ...enmascararFila(fila) }));
      return Promise.resolve();
    },
  };
}

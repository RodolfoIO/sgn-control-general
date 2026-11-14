// Registrador por consola: una línea JSON por fila, ya enmascarada. Es el modo por
// defecto (`BITACORA_MODO=consola`) mientras no exista la RPC de F2-A1, y el respaldo
// del registrador por RPC cuando la base falla. En el compose se ve con
// `docker compose logs functions`.

import type { FilaBitacora } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { enmascararFila } from "./enmascarar.ts";

export type Escritor = (linea: string) => void;

export function crearRegistradorConsola(
  escribir: Escritor = (linea) => console.log(linea),
): Registrador {
  return {
    registrar(fila: FilaBitacora) {
      escribir(JSON.stringify({ tipo: "bitacora_agente", ...enmascararFila(fila) }));
      return Promise.resolve();
    },
  };
}

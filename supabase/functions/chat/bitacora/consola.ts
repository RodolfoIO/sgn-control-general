// Registrador por consola: una línea JSON por fila, ya enmascarada. Es el modo por
// defecto del código (`BITACORA_MODO=consola`; el compose usa `rpc`) y el respaldo del
// registrador por RPC cuando la base falla. En el compose se ve con
// `docker compose logs functions`.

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

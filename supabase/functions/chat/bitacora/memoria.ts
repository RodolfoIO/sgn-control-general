// Registrador en memoria: guarda las filas (ya enmascaradas) para inspeccionarlas en
// pruebas y en desarrollo local (`BITACORA_MODO=memoria`). No persiste nada.

import type { RegistroEjecucion } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { enmascararFila } from "./enmascarar.ts";

export interface RegistradorMemoria extends Registrador {
  readonly filas: RegistroEjecucion[];
}

export function crearRegistradorMemoria(): RegistradorMemoria {
  const filas: RegistroEjecucion[] = [];
  return {
    filas,
    registrar(fila) {
      filas.push(enmascararFila(fila));
      return Promise.resolve();
    },
  };
}

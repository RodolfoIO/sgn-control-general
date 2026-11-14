// Registrador en memoria: guarda las filas (ya enmascaradas) para inspeccionarlas en
// pruebas y en desarrollo local (`BITACORA_MODO=memoria`). No persiste nada.

import type { FilaBitacora } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { enmascararFila } from "./enmascarar.ts";

export interface RegistradorMemoria extends Registrador {
  readonly filas: FilaBitacora[];
}

export function crearRegistradorMemoria(): RegistradorMemoria {
  const filas: FilaBitacora[] = [];
  return {
    filas,
    registrar(fila) {
      filas.push(enmascararFila(fila));
      return Promise.resolve();
    },
  };
}

// Notificador doble: acumula los avisos de escalamiento en memoria.
// PROVISIONAL(F5-A1): el carril A lo reemplaza por el aviso real (correo o similar).

import type { Notificador } from "../flujo/types.ts";

export interface NotificadorFake extends Notificador {
  readonly avisos: { trace_id: string; motivo: string }[];
}

export function crearNotificadorFake(): NotificadorFake {
  const avisos: { trace_id: string; motivo: string }[] = [];
  return {
    avisos,
    notificarEscalamiento(aviso) {
      avisos.push({ ...aviso });
      return Promise.resolve();
    },
  };
}

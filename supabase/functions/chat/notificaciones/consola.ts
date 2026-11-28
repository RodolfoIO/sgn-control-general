// Notificador por consola (F5-A1): una línea JSON por escalamiento en el log de la función.
// Es el modo del compose local, donde no hay SMTP: se ve con `docker compose logs functions`.
// Lleva lo mismo que el correo (trace_id y motivo saneado) y nada más.

import type { Notificador } from "../flujo/types.ts";
import { sanearMotivo } from "./correo.ts";

export function crearNotificadorConsola(
  escribir: (linea: string) => void = (linea) => console.warn(linea),
): Notificador {
  return {
    notificarEscalamiento(aviso) {
      escribir(JSON.stringify({
        tipo: "escalamiento_asistente",
        trace_id: aviso.trace_id,
        motivo: sanearMotivo(aviso.motivo),
      }));
      return Promise.resolve();
    },
  };
}

// Fábrica del notificador de escalamientos (F5-A1). Lee el entorno solo a través de un
// `LectorEntorno`, como providers/index.ts, para probarla sin Deno.env.
//
// Variables:
// - ASISTENTE_NOTIFICAR_ESCALAMIENTO: `ninguno` (por defecto) | `consola` | `correo`.
//   Cualquier otro valor cae en `ninguno`: sin configuración explícita nunca se manda un correo
//   (pruebas, CI y desarrollo quedan apagados). El compose local usa `consola`.
// - Solo con `correo`:
//   - ASISTENTE_NOTIFICAR_A: correos separados por coma que reciben el aviso.
//   - GOOGLE_APPS_SCRIPT_URL y GOOGLE_APPS_SCRIPT_API_KEY: el mismo servicio de correo de
//     `enviar-vale-inventario` (secretos de Supabase, nunca en VITE_* ni en archivos).
//   - EMAIL_SENDER_NAME, EMAIL_REPLY_TO: opcionales, también los usa `enviar-vale-inventario`.
//   - ASISTENTE_NOTIFICAR_ENTORNO: etiqueta del asunto (p. ej. produccion).
//   - ASISTENTE_NOTIFICAR_MAX (por defecto 10): avisos máximos cada 10 minutos por instancia.
//   Con `correo` y configuración incompleta o inválida NO se rompe el arranque ni el chat: se
//   degrada a `consola` y se devuelve una advertencia para que `index.ts` la escriba en el log.

import type { LectorEntorno } from "../config.ts";
import type { Notificador } from "../flujo/types.ts";
import { crearNotificadorConsola } from "./consola.ts";
import { crearNotificadorCorreo, LIMITE_AVISOS_POR_DEFECTO } from "./correo.ts";

export type ModoNotificacion = "ninguno" | "consola" | "correo";

export function modoNotificacion(env: LectorEntorno): ModoNotificacion {
  const v = env("ASISTENTE_NOTIFICAR_ESCALAMIENTO")?.trim().toLowerCase();
  return v === "consola" || v === "correo" ? v : "ninguno";
}

export interface NotificadorConfigurado {
  /** `undefined` = apagado: el ejecutor no notifica. */
  notificador: Notificador | undefined;
  /** Modo efectivo (puede ser `consola` si `correo` estaba mal configurado). */
  modo: ModoNotificacion;
  advertencia?: string;
}

export function crearNotificador(
  env: LectorEntorno,
  opciones: { fetch?: typeof fetch } = {},
): NotificadorConfigurado {
  const modo = modoNotificacion(env);
  if (modo === "ninguno") return { notificador: undefined, modo };
  if (modo === "consola") return { notificador: crearNotificadorConsola(), modo };

  const max = Number(env("ASISTENTE_NOTIFICAR_MAX"));
  try {
    const notificador = crearNotificadorCorreo({
      url: env("GOOGLE_APPS_SCRIPT_URL")?.trim() ?? "",
      apiKey: env("GOOGLE_APPS_SCRIPT_API_KEY")?.trim() ?? "",
      destinatarios: (env("ASISTENTE_NOTIFICAR_A") ?? "").split(","),
      remitente: env("EMAIL_SENDER_NAME"),
      responderA: env("EMAIL_REPLY_TO"),
      entorno: env("ASISTENTE_NOTIFICAR_ENTORNO"),
      limite: Number.isInteger(max) && max > 0 ? { ...LIMITE_AVISOS_POR_DEFECTO, max } : undefined,
      fetch: opciones.fetch,
    });
    return { notificador, modo };
  } catch (e) {
    const motivo = e instanceof Error ? e.message : "configuración inválida";
    return {
      notificador: crearNotificadorConsola(),
      modo: "consola",
      advertencia:
        `ASISTENTE_NOTIFICAR_ESCALAMIENTO=correo no se pudo activar (${motivo}); se usa consola`,
    };
  }
}

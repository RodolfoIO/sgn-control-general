// Notificador real de escalamientos por correo (tarea F5-A1).
//
// Cuando un flujo termina en ESCALAR el ejecutor llama a `notificarEscalamiento({ trace_id,
// motivo })` (flujo/ejecutor.ts). Este notificador manda un correo a las personas responsables
// con la referencia `trace_id` para que busquen el caso en `agentes.agent_execution_log`.
//
// Patrón de envío: el mismo servicio que `enviar-vale-inventario` (POST con JSON al Apps Script
// de Google configurado en GOOGLE_APPS_SCRIPT_URL / GOOGLE_APPS_SCRIPT_API_KEY, con `to`,
// `subject`, `htmlBody`, `senderName`, `replyTo`). No hay SMTP en el compose local: por eso el
// modo `correo` solo se activa por configuración explícita (ver notificaciones/index.ts) y en
// local se usa `consola`.
//
// Qué NO lleva el correo, a propósito: la pregunta de la persona, su correo o su identificador,
// el SQL, las filas ni el texto que devolvió el modelo. Solo el trace_id (un UUID) y un motivo
// corto sin cifras ni direcciones. Todo lo demás se consulta en la bitácora con el trace_id,
// donde el acceso está controlado.
//
// Garantías de seguridad y de disponibilidad:
// - Nunca lanza hacia el flujo con detalles de la configuración: los errores no incluyen la
//   llave ni el cuerpo de la respuesta del proveedor (el ejecutor además los captura).
// - Antiabuso: una persona hostil podría provocar muchos ESCALAR para inundar la bandeja. Hay
//   dos frenos en memoria por instancia: un mismo trace_id se avisa una sola vez, y como máximo
//   `limite.max` avisos por ventana (por defecto 10 cada 10 minutos); los demás se omiten con una
//   línea de advertencia en el log. La bitácora conserva todos los casos.
// - Tiempo máximo por envío (10 s) para no retener la respuesta al usuario.

import type { Notificador } from "../flujo/types.ts";

export const TIMEOUT_CORREO_MS = 10_000;
export const LIMITE_AVISOS_POR_DEFECTO = { max: 10, ventanaMs: 10 * 60 * 1000 } as const;
const MAX_LARGO_MOTIVO = 200;
const MAX_TRACE_RECORDADOS = 500;

const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OpcionesNotificadorCorreo {
  /** URL https del servicio de correo (GOOGLE_APPS_SCRIPT_URL). */
  url: string;
  /** Llave del servicio de correo (GOOGLE_APPS_SCRIPT_API_KEY). Nunca se registra ni se devuelve. */
  apiKey: string;
  /** Personas que reciben el aviso (al menos una). */
  destinatarios: readonly string[];
  /** Nombre del remitente (EMAIL_SENDER_NAME). */
  remitente?: string;
  /** Dirección de respuesta opcional (EMAIL_REPLY_TO). */
  responderA?: string;
  /** Etiqueta del entorno que va en el asunto (p. ej. "produccion", "staging"). */
  entorno?: string;
  limite?: { max: number; ventanaMs: number };
  /** `fetch` inyectable para pruebas sin red. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Reloj en ms (inyectable para probar la ventana sin dormir). */
  reloj?: () => number;
  /** Destino de las advertencias (por defecto console.warn). */
  advertir?: (mensaje: string) => void;
}

const escaparHtml = (v: string) =>
  v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll(
    '"',
    "&quot;",
  )
    .replaceAll("'", "&#39;");

/**
 * Motivo apto para un correo: una sola línea, sin direcciones de correo, sin UUID, sin cifras
 * largas y de largo acotado. El ejecutor ya enmascara los números; esto es una segunda barrera
 * porque el correo sale de la organización.
 */
export function sanearMotivo(motivo: string): string {
  const limpio = motivo
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[^\s@]+@[^\s@]+/g, "[correo]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
    .replace(/\d{4,}/g, "#")
    .replace(/\s+/g, " ")
    .trim();
  const motivoFinal = limpio || "sin motivo";
  return motivoFinal.length > MAX_LARGO_MOTIVO
    ? `${motivoFinal.slice(0, MAX_LARGO_MOTIVO)}…`
    : motivoFinal;
}

/** Valida y normaliza la configuración; lanza `Error` con un mensaje sin la llave. */
export function validarOpcionesCorreo(o: OpcionesNotificadorCorreo): string[] {
  let url: URL;
  try {
    url = new URL(o.url);
  } catch {
    throw new Error("la URL del servicio de correo no es válida");
  }
  if (url.protocol !== "https:") throw new Error("la URL del servicio de correo debe ser https");
  if (!o.apiKey.trim()) throw new Error("falta la llave del servicio de correo");
  const destinatarios = [...new Set(o.destinatarios.map((d) => d.trim().toLowerCase()))]
    .filter(Boolean);
  if (destinatarios.length === 0) throw new Error("falta al menos un destinatario del aviso");
  if (destinatarios.some((d) => !PATRON_CORREO.test(d))) {
    throw new Error("hay destinatarios del aviso con formato de correo inválido");
  }
  if (o.responderA && !PATRON_CORREO.test(o.responderA.trim())) {
    throw new Error("la dirección de respuesta del aviso no es válida");
  }
  return destinatarios;
}

function armarHtml(traceId: string, motivo: string, entorno: string): string {
  return `<div style="font-family:Arial,sans-serif;color:#1f2937;max-width:640px">` +
    `<h2 style="color:#123b70">Caso escalado del asistente de SGN Control</h2>` +
    `<p>Una consulta al asistente terminó en <strong>ESCALAR</strong> y requiere revisión.</p>` +
    `<table style="border-collapse:collapse;font-size:14px">` +
    `<tr><td style="padding:4px 12px 4px 0"><strong>Referencia (trace_id)</strong></td>` +
    `<td style="padding:4px 0"><code>${escaparHtml(traceId)}</code></td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><strong>Motivo</strong></td>` +
    `<td style="padding:4px 0">${escaparHtml(motivo)}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><strong>Entorno</strong></td>` +
    `<td style="padding:4px 0">${escaparHtml(entorno)}</td></tr></table>` +
    `<p>Para ver el recorrido completo, busque esa referencia en la bitácora de agentes ` +
    `(<code>agentes.agent_execution_log</code>, columna <code>trace_id</code>).</p>` +
    `<p style="font-size:12px;color:#6b7280">Este aviso no incluye la pregunta de la persona ni ` +
    `datos de la consulta, a propósito.</p></div>`;
}

export function crearNotificadorCorreo(opciones: OpcionesNotificadorCorreo): Notificador {
  const destinatarios = validarOpcionesCorreo(opciones);
  const llamar = opciones.fetch ?? fetch;
  const timeoutMs = opciones.timeoutMs ?? TIMEOUT_CORREO_MS;
  const reloj = opciones.reloj ?? Date.now;
  const limite = opciones.limite ?? LIMITE_AVISOS_POR_DEFECTO;
  const advertir = opciones.advertir ?? ((m: string) => console.warn(m));
  const entorno = opciones.entorno?.trim() || "no indicado";

  const enviados = new Set<string>();
  let marcas: number[] = [];

  return {
    async notificarEscalamiento(aviso) {
      const traceId = aviso.trace_id;
      // Un identificador que no sea UUID no puede venir del flujo: se descarta antes de armar nada.
      if (!PATRON_UUID.test(traceId)) {
        advertir("aviso de escalamiento omitido: trace_id inválido");
        return;
      }
      if (enviados.has(traceId)) return;

      const ahora = reloj();
      marcas = marcas.filter((t) => ahora - t < limite.ventanaMs);
      if (marcas.length >= limite.max) {
        advertir(
          `aviso de escalamiento omitido por límite (${limite.max} cada ${
            Math.round(limite.ventanaMs / 60000)
          } min); el caso ${traceId} sigue en la bitácora`,
        );
        return;
      }
      marcas.push(ahora);
      enviados.add(traceId);
      if (enviados.size > MAX_TRACE_RECORDADOS) {
        enviados.delete(enviados.values().next().value as string);
      }

      const motivo = sanearMotivo(aviso.motivo);
      const respuesta = await llamar(opciones.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          apiKey: opciones.apiKey,
          to: destinatarios.join(","),
          subject: `[SGN Asistente] Caso escalado ${traceId.slice(0, 8)} (${entorno})`,
          htmlBody: armarHtml(traceId, motivo, entorno),
          senderName: opciones.remitente?.trim() || "SGN Control - Asistente",
          ...(opciones.responderA?.trim() ? { replyTo: opciones.responderA.trim() } : {}),
        }),
      });
      let confirmado: { success?: boolean } | null = null;
      try {
        confirmado = JSON.parse(await respuesta.text()) as { success?: boolean };
      } catch {
        confirmado = null;
      }
      // Sin detalle del proveedor ni de la configuración: solo el código HTTP.
      if (!respuesta.ok || confirmado?.success !== true) {
        throw new Error(`el servicio de correo no confirmó el aviso (HTTP ${respuesta.status})`);
      }
    },
  };
}

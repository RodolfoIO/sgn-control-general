import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server";

const requiredCc = "jose.ruiz@cdag.com.gt";
const maxPdfBytes = 7 * 1024 * 1024;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const allowedOrigins = new Set([
  "https://sgn-control-general.netlify.app",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
]);
const corsHeaders = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://sgn-control-general.netlify.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
};
type Payload = { voucherId?: unknown; to?: unknown; cc?: unknown; pdfBase64?: unknown; mimeType?: unknown; fileName?: unknown; idempotencyKey?: unknown };
type Voucher = { id: string; correlativo: string; origen_responsable: string; origen_instalacion: string; destino_responsable: string; destino_instalacion: string; observaciones: string | null; creado_por: string };
type Asset = { numero_inventario: string; descripcion: string; serie: string | null; valor: number | string | null };
const json = (request: Request, body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: corsHeaders(request) });
const normalizeEmails = (value: unknown) => {
  const values = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const emails = values.map((item) => String(item).trim().toLowerCase()).filter(Boolean);
  if (emails.some((email) => !emailPattern.test(email))) throw new Error("Hay direcciones de correo inválidas.");
  return [...new Set(emails)];
};
const escapeHtml = (value: string | null | undefined) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const formatValue = (value: number | string | null) => value === null ? "—" : new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(Number(value));
const buildHtml = (voucher: Voucher, assets: Asset[]) => {
  const logoBase = Deno.env.get("APP_PUBLIC_URL") ?? "https://sgn-control-general.netlify.app";
  const rows = assets.map((asset, index) => `<tr><td style="padding:8px;border:1px solid #d1d5db;text-align:center">${index + 1}</td><td style="padding:8px;border:1px solid #d1d5db">${escapeHtml(asset.descripcion)}<br><small>Inventario: ${escapeHtml(asset.numero_inventario)} · Serie: ${escapeHtml(asset.serie || "—")}</small></td><td style="padding:8px;border:1px solid #d1d5db;text-align:right">${formatValue(asset.valor)}</td></tr>`).join("");
  return `<div style="font-family:Arial,sans-serif;color:#1f2937;max-width:720px;margin:auto"><img src="${logoBase}/LOGO-CDAG.png" alt="CDAG" style="height:60px;display:block;margin:0 auto 18px"><h2 style="color:#123b70;text-align:center">Vale de entrega de bienes</h2><p>Estimado(a) ${escapeHtml(voucher.destino_responsable)}:</p><p>Se remite el vale <strong>${escapeHtml(voucher.correlativo)}</strong> para el traslado desde <strong>${escapeHtml(voucher.origen_instalacion)}</strong> hacia <strong>${escapeHtml(voucher.destino_instalacion)}</strong>.</p><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#d9e4f5"><th style="padding:8px;border:1px solid #d1d5db">No.</th><th style="padding:8px;border:1px solid #d1d5db;text-align:left">Bien</th><th style="padding:8px;border:1px solid #d1d5db">Valor</th></tr></thead><tbody>${rows}</tbody></table>${voucher.observaciones ? `<p><strong>Observaciones:</strong> ${escapeHtml(voucher.observaciones)}</p>` : ""}<p>Cuando exista envío o comisión desde su instalación hacia el Palacio de los Deportes, por favor remita el vale original firmado.</p><p>Atentamente,<br><strong>Confederación Deportiva Autónoma de Guatemala</strong></p></div>`;
};
const handler = withSupabase({ auth: "user" }, async (request, ctx) => {
  let attemptId: string | undefined;
  try {
    const payload = await request.json() as Payload;
    if (typeof payload.voucherId !== "string" || typeof payload.idempotencyKey !== "string" || typeof payload.pdfBase64 !== "string" || payload.mimeType !== "application/pdf" || typeof payload.fileName !== "string" || !payload.fileName.toLowerCase().endsWith(".pdf")) return json(request, { error: "La solicitud de envío no es válida." }, 400);
    const pdf = payload.pdfBase64.includes(",") ? payload.pdfBase64.split(",").pop() ?? "" : payload.pdfBase64;
    if (!/^[a-z0-9+/]+={0,2}$/i.test(pdf) || Uint8Array.from(atob(pdf), (character) => character.charCodeAt(0)).byteLength > maxPdfBytes) return json(request, { error: "El PDF no es válido o excede 7 MB." }, 400);
    const to = normalizeEmails(payload.to); const requestedCc = normalizeEmails(payload.cc);
    if (!to.length) return json(request, { error: "Debe agregar al menos un destinatario principal válido." }, 400);
    const { data: authData, error: authError } = await ctx.supabase.auth.getUser();
    if (authError || !authData.user) return json(request, { error: "No fue posible validar la sesión." }, 401);
    const authorization = await ctx.supabase.rpc("inventario_validar_envio_vale", { p_vale_id: payload.voucherId });
    if (authorization.error) return json(request, { error: authorization.error.message }, 403);
    const detail = await ctx.supabase.rpc("inventario_obtener_vale", { p_vale_id: payload.voucherId });
    if (detail.error) return json(request, { error: detail.error.message }, 403);
    const voucher = detail.data.vale as Voucher; const assets = detail.data.bienes as Asset[];
    const reservation = await ctx.supabaseAdmin.rpc("inventario_reservar_entrega_vale_interna", { p_vale_id: payload.voucherId, p_clave_idempotencia: payload.idempotencyKey, p_solicitado_por: authData.user.id });
    if (reservation.error) return json(request, { error: reservation.error.message }, 409);
    if (reservation.data.estado === "enviado") return json(request, { ok: true, alreadySent: true, transferDate: reservation.data.fecha_traslado });
    attemptId = reservation.data.intento_id;
    if (reservation.data.estado === "confirmado_proveedor") {
      const recovered = await ctx.supabaseAdmin.rpc("inventario_finalizar_entrega_vale_interna", { p_intento_id: attemptId });
      if (recovered.error) return json(request, { error: recovered.error.message, deliveryAccepted: true }, 502);
      return json(request, { ok: true, alreadySent: true, transferDate: recovered.data.fecha_traslado });
    }
    if (reservation.data.estado !== "reservado") return json(request, { error: "El intento anterior no está disponible para reenvío." }, 409);
    const creator = await ctx.supabaseAdmin.auth.admin.getUserById(voucher.creado_por); const creatorEmail = creator.data.user?.email?.trim().toLowerCase();
    const cc = [...new Set([...requestedCc, requiredCc, ...(creatorEmail && emailPattern.test(creatorEmail) ? [creatorEmail] : [])])].filter((email) => !to.includes(email));
    const providerUrl = Deno.env.get("GOOGLE_APPS_SCRIPT_URL")?.trim();
    const providerApiKey = Deno.env.get("GOOGLE_APPS_SCRIPT_API_KEY")?.trim();
    if (!providerUrl || !providerApiKey) throw new Error("El servicio de correo no está configurado en Supabase.");
    try {
      const parsedProviderUrl = new URL(providerUrl);
      if (parsedProviderUrl.protocol !== "https:") throw new Error();
    } catch {
      throw new Error("La URL configurada para el servicio de correo no es válida.");
    }
    const response = await fetch(providerUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: providerApiKey, to: to.join(","), cc: cc.join(","), subject: `Vale de entrega de bienes ${voucher.correlativo}`, htmlBody: buildHtml(voucher, assets), senderName: Deno.env.get("EMAIL_SENDER_NAME") ?? "CDAG - Gestión de Instalaciones", ...(Deno.env.get("EMAIL_REPLY_TO") ? { replyTo: Deno.env.get("EMAIL_REPLY_TO") } : {}), attachments: [{ fileName: payload.fileName, mimeType: "application/pdf", base64: pdf }] }) });
    const providerText = await response.text();
    const provider = (() => {
      try {
        return JSON.parse(providerText) as { success?: boolean; message?: string };
      } catch {
        return null;
      }
    })();
    if (!response.ok || provider?.success !== true) {
      const contentType = response.headers.get("content-type") ?? "sin tipo de contenido";
      throw new Error(provider?.message || `El servicio de correo no confirmó el envío (HTTP ${response.status}; ${contentType}).`);
    }
    const accepted = await ctx.supabaseAdmin.rpc("inventario_confirmar_proveedor_entrega_vale_interna", { p_intento_id: attemptId });
    if (accepted.error) return json(request, { error: accepted.error.message, deliveryAccepted: true }, 502);
    const completed = await ctx.supabaseAdmin.rpc("inventario_finalizar_entrega_vale_interna", { p_intento_id: attemptId });
    if (completed.error) return json(request, { error: completed.error.message, deliveryAccepted: true }, 502);
    return json(request, { ok: true, transferDate: completed.data.fecha_traslado, recipients: { to, cc } });
  } catch (error) {
    if (attemptId) await ctx.supabaseAdmin.rpc("inventario_fallar_entrega_vale_interna", { p_intento_id: attemptId, p_error: error instanceof Error ? error.message : "Error inesperado" });
    return json(request, { error: error instanceof Error ? error.message : "No fue posible enviar el vale." }, 400);
  }
});
export default { fetch: (request: Request) => request.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders(request) }) : handler(request) };

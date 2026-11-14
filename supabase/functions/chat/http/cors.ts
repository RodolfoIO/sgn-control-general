// Encabezados CORS de /functions/v1/chat (tarea F2-B2).
// El origen permitido llega desde `ALLOWED_ORIGIN` (lo lee index.ts); por defecto, Vite local.

export const ORIGEN_POR_DEFECTO = "http://localhost:5173";

export type EncabezadosCors = Record<string, string>;

export function crearEncabezadosCors(origen: string | undefined): EncabezadosCors {
  return {
    "Access-Control-Allow-Origin": origen?.trim() || ORIGEN_POR_DEFECTO,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

// Encabezados CORS de /functions/v1/chat (tarea F2-B2).
// El origen permitido llega desde `ALLOWED_ORIGIN` (lo lee index.ts); por defecto, Vite local.

export const ORIGEN_POR_DEFECTO = "http://localhost:5173";
export const ORIGENES_PERMITIDOS_POR_DEFECTO = [
  ORIGEN_POR_DEFECTO,
  "https://sgn-control-general.netlify.app",
] as const;

export type EncabezadosCors = Record<string, string>;

export function crearEncabezadosCors(
  origen: string | undefined,
  origenSolicitante?: string | null,
): EncabezadosCors {
  const permitidos = new Set(
    (origen?.trim() ? origen.split(",") : ORIGENES_PERMITIDOS_POR_DEFECTO)
      .map((valor) => valor.trim())
      .filter(Boolean),
  );
  const origenPermitido = origenSolicitante && permitidos.has(origenSolicitante)
    ? origenSolicitante
    : ORIGEN_POR_DEFECTO;
  return {
    "Access-Control-Allow-Origin": origenPermitido,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export function crearEncabezadosCorsPorPeticion(
  origenConfigurado: string | undefined,
): (req: Request) => EncabezadosCors {
  return (req) => crearEncabezadosCors(origenConfigurado, req.headers.get("Origin"));
}

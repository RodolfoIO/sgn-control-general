import type { IngresosInfoResponse } from "@/interfaces/ingresos.response";

export const fetchIngresos = async (): Promise<IngresosInfoResponse[]> => {
  const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
  googleUrl.searchParams.append("info", "ingresos");

  const res = await fetch(googleUrl);

  if (!res.ok) {
    throw new Error(`Ingresos request failed (${res.status})`);
  }

  const payload: unknown = await res.json();

  if (Array.isArray(payload)) {
    return payload as IngresosInfoResponse[];
  }

  // Algunas versiones del servicio envuelven el resultado en una propiedad data.
  if (
    typeof payload === "object" &&
    payload !== null &&
    "data" in payload &&
    Array.isArray(payload.data)
  ) {
    return payload.data as IngresosInfoResponse[];
  }

  throw new Error("La respuesta de ingresos no contiene una lista válida");
};

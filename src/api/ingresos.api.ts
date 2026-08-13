import type { IngresosInfoResponse } from "@/interfaces/ingresos.response";

export const fetchIngresos = async (): Promise<IngresosInfoResponse[]> => {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
    googleUrl.searchParams.append("info", "ingresos");
  
    const res = await fetch(googleUrl);
  
    if (!res.ok) {
      throw new Error("Ingresos request failed");
    }
  
    return res.json();
  };
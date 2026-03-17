import type { GastosResponse } from "@/interfaces/gasto.response";

export const fetchGastos = async (): Promise<GastosResponse[]> => {
    const res = await fetch(import.meta.env.VITE_GASTOS_API);
  
    if (!res.ok) throw new Error("Gasto request failed");
  
    return res.json();
  };
import type { ViaticosResponse } from "@/interfaces/viatico.response";

export const fetchViaticos = async (): Promise<ViaticosResponse[]> => {
    const res = await fetch(import.meta.env.VITE_VIATICOS_API);
  
    if (!res.ok) throw new Error("Viatico request failed");
    return res.json();
  };
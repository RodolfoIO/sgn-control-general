import { viaticoParse } from "@/helpers/viaticoParse";
import type { EstadoViatico } from "@/interfaces/budgetInfo.interface";
import type { ViaticosResponse } from "@/interfaces/viatico.response";
import type { Viatico } from "@/interfaces/viatico.interface";

export const getViaticos = async (estados: EstadoViatico[]): Promise<Viatico[]> => {
  const res = await fetch(import.meta.env.VITE_VIATICOS_API);

  if (!res.ok) {
    throw new Error("Viatico request failed");
  }

  const data = (await res.json()) as ViaticosResponse[];

  return viaticoParse(data,estados);
};
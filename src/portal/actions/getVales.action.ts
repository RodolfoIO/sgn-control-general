import { valeParse } from "@/helpers/valesParse";
import type { EstadoVale } from "@/interfaces/budgetInfo.interface";
import type { Vale } from "@/interfaces/vale.interface";
import type { ValesResponse } from "@/interfaces/vale.response";

export const getVales = async (estados:EstadoVale[]): Promise<Vale[]> => {
  const res = await fetch(import.meta.env.VITE_VALES_API);

  if (!res.ok) {
    throw new Error("Vale request failed");
  }

  const data = (await res.json()) as ValesResponse[];

  return valeParse(data,estados);
};
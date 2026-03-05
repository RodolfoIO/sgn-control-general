import { valeParse } from "@/helpers/valesParse";
import type { Vale } from "@/interfaces/budgetInfo.interface";
import type { ValesResponse } from "@/interfaces/budgetInfo.response";

export const getVales = async (): Promise<Vale[]> => {
  const res = await fetch(import.meta.env.VITE_VALES_API);

  if (!res.ok) {
    throw new Error("Vale request failed");
  }

  const data = (await res.json()) as ValesResponse[];

  return valeParse(data);
};
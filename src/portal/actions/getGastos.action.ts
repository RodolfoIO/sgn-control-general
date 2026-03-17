import { gastosParse } from "@/helpers/gastosParse";
import type { CategoriaGasto } from "@/interfaces/budgetInfo.interface";
import type { GastosResponse } from "@/interfaces/gasto.response";
import type { Gasto } from "@/interfaces/gastos.interface";

export const getGastos = async (categorias: CategoriaGasto[]): Promise<Gasto[]> => {
  const res = await fetch(import.meta.env.VITE_GASTOS_API);

  if (!res.ok) {
    throw new Error("Gasto request failed");
  }

  const data = (await res.json()) as GastosResponse[];

  return gastosParse(data, categorias);
};
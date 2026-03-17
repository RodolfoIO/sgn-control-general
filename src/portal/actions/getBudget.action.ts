import { budgetParse } from "@/helpers/budgetParse";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";
import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";

export const getBudgetAction = async (): Promise<BudgetInfo> => {
  try {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
    googleUrl.searchParams.append("info", "presupuesto");

    const presupuestoRes = await fetch(googleUrl.toString());

    if (!presupuestoRes.ok) throw new Error("Budget request failed");

    const informacionPresupuestaria =
      (await presupuestoRes.json()) as BudgetInfoResponse;

    return budgetParse(informacionPresupuestaria);

  } catch (error) {
    console.error("Error fetching budget:", error);
    throw error;
  }
};
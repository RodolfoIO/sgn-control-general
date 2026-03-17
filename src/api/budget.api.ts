import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";

export const fetchBudget = async (): Promise<BudgetInfoResponse> => {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
    googleUrl.searchParams.append("info", "presupuesto");
  
    const res = await fetch(googleUrl);
  
    if (!res.ok) {
      throw new Error("Budget request failed");
    }
  
    return res.json();
  };
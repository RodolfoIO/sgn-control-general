import { useQuery } from "@tanstack/react-query";
import { fetchBudget } from "@/api/budget.api";
import { budgetQueryKey } from "@/queries/budget/useBudgetManagementQuery";

export const useBudgetQuery = () => {
  return useQuery({
    queryKey: budgetQueryKey,
    queryFn: fetchBudget,
    staleTime: 1000 * 60 * 10,
  });
};

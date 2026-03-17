import { useQuery } from "@tanstack/react-query";
import { fetchBudget } from "@/api/budget.api";

export const useBudgetQuery = () => {
  return useQuery({
    queryKey: ["budget"],
    queryFn: fetchBudget,
    staleTime: 1000 * 60 * 10,
  });
};
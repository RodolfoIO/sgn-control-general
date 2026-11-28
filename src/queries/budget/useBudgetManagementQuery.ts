import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  deleteBudgetRecord,
  fetchBudget,
  saveBudgetRecord,
} from "@/api/budget.api";
import type {
  BudgetRecordType,
  SaveBudgetRecordVariables,
} from "@/interfaces/budgetInfo.response";

export const budgetQueryKey = ["budget"] as const;

export const useBudgetManagementQuery = () =>
  useQuery({
    queryKey: budgetQueryKey,
    queryFn: fetchBudget,
    staleTime: 1000 * 60 * 5,
  });

export const useSaveBudgetRecordMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: SaveBudgetRecordVariables) =>
      saveBudgetRecord(variables),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: budgetQueryKey });
    },
  });
};

export const useDeleteBudgetRecordMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ tipo, id }: { tipo: BudgetRecordType; id: string }) =>
      deleteBudgetRecord(tipo, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: budgetQueryKey });
    },
  });
};

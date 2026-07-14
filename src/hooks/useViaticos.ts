import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { useViaticosQuery } from "@/queries/useViaticosQuery";
import { useMemo } from "react";
import { useBudgetDashboard } from "./useBudgetDashboard";

export const useViaticos = () => {
  const { data: budgetData } = useBudgetDashboard();
  const { data = [], isLoading } = useViaticosQuery(budgetData?.estadoViaticos);
  const metrics = useMemo(() => {
    return getViaticosMetrics(data);
  }, [data]);

  return {
    viaticos: data,
    metrics,
    isLoading,
  };
};

import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { useViaticosQuery } from "@/queries/useViaticosQuery";
import { useMemo } from "react";
import { useBudgetDashboard } from "./useBudgetDashboard";

export const useViaticos = () => {
  const { data: budgetData } = useBudgetDashboard();
  const { data:viaticosData = [], isLoading } = useViaticosQuery(budgetData?.estadoViaticos);
  
  const metrics = useMemo(() => {
    return getViaticosMetrics(viaticosData);
  }, [viaticosData]);

  const years = useMemo(() => {
    if (!viaticosData) return [];

    const years = new Set<number>();
    viaticosData.forEach((item) => {
      if (item.anio) {
        years.add(item.anio);
      }
    });

    return [...years].sort((a, b) => b - a);
  }, [viaticosData]);

  return {
    viaticosData,
    metrics,
    isLoading,
    years,
  };
};

import { useMemo } from "react";
import { useValesQuery } from "@/queries/useValesQuery";
import { getValeMetrics } from "@/helpers/getValeMetrics";
import type { EstadoVale } from "@/interfaces/budgetInfo.interface";

export const useVales = (estados: EstadoVale[]) => {
  const { data = [], isLoading } = useValesQuery(estados);

  const metrics = useMemo(() => {
    return getValeMetrics(data);
  }, [data]);

  return {
    vales: data,
    metrics,
    loading: isLoading,
  };
};
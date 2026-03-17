import { getGastosMetrics } from "@/helpers/getGastosMetrics";
import type { CategoriaGasto } from "@/interfaces/budgetInfo.response";
import { useGastosQuery } from "@/queries/useGastosQuery";
import { useMemo } from "react";

export const useGastos = (categorias: CategoriaGasto[]) => {
    const { data = [], isLoading } = useGastosQuery(categorias);
  
    const metrics = useMemo(() => {
      return getGastosMetrics(data);
    }, [data]);
  
    return {
      gastos: data,
      metrics,
      loading: isLoading,
    };
  };
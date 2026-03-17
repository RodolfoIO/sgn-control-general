import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import type { EstadoViatico } from "@/interfaces/budgetInfo.interface";
import { useViaticosQuery } from "@/queries/useViaticosQuery";
import { useMemo } from "react";

export const useViaticos = (estados: EstadoViatico[]) => {
    const { data = [], isLoading } = useViaticosQuery(estados);
  
    const metrics = useMemo(() => {
      return getViaticosMetrics(data);
    }, [data]);
  
    return {
      viaticos: data,
      metrics,
      loading: isLoading,
    };
  };
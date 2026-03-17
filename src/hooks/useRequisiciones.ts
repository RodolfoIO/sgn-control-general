import { useMemo } from "react";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { getRequisitionMetrics } from "@/helpers/getRequisitionMetrics";
import type { EstadoRequisiciones } from "@/interfaces/budgetInfo.interface";

export const useRequisiciones = (estados: EstadoRequisiciones[]) => {
  const { data = [], isLoading } = useRequisicionesQuery(estados);

  const metrics = useMemo(() => {
    return getRequisitionMetrics(data);
  }, [data]);

  return {
    requisiciones: data,
    metrics,
    loading: isLoading,
  };
};
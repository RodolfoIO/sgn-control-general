import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";

import { fetchBudget } from "@/api/budget.api";
import { fetchRequisiciones } from "@/api/requisiciones.api";
import { fetchVales } from "@/api/vales.api";
import { fetchViaticos } from "@/api/viaticos.api";
import { fetchGastos } from "@/api/gastos.api";

import { requisitionParse } from "@/helpers/requisitionParse";
import { valeParse } from "@/helpers/valesParse";
import { viaticoParse } from "@/helpers/viaticoParse";
import { gastosParse } from "@/helpers/gastosParse";
import { budgetParse } from "@/helpers/budgetParse";

export const useBudgetDashboard = () => {
  const results = useQueries({
    queries: [
      {
        queryKey: ["budget"],
        queryFn: fetchBudget,
      },
      {
        queryKey: ["requisiciones"],
        queryFn: fetchRequisiciones,
      },
      {
        queryKey: ["vales"],
        queryFn: fetchVales,
      },
      {
        queryKey: ["viaticos"],
        queryFn: fetchViaticos,
      },
      {
        queryKey: ["gastos"],
        queryFn: fetchGastos,
      },
    ],
  });

  const [
    budgetQuery,
    requisicionesQuery,
    valesQuery,
    viaticosQuery,
    gastosQuery,
  ] = results;

  const loading = results.some((q) => q.isLoading);

  const data = useMemo(() => {
    if (!budgetQuery.data) return null;
  
    const budget = budgetParse(budgetQuery.data);
  
    const requisiciones = requisicionesQuery.data
      ? requisitionParse(
          requisicionesQuery.data,
          budget.estadoRequisiciones
        )
      : [];
  
    const vales = valesQuery.data
      ? valeParse(valesQuery.data, budget.estadoVales)
      : [];
  
    const viaticos = viaticosQuery.data
      ? viaticoParse(viaticosQuery.data, budget.estadoViaticos)
      : [];
  
    const gastos = gastosQuery.data
      ? gastosParse(gastosQuery.data, budget.categoriaGastos)
      : [];
  
    return {
      ...budget,
      requisiciones,
      vales,
      viaticos,
      gastos,
    };
  }, [
    budgetQuery.data,
    requisicionesQuery.data,
    valesQuery.data,
    viaticosQuery.data,
    gastosQuery.data,
  ]);

  return {
    data,
    loading,
  };
};
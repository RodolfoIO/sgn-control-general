import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";

import { fetchBudgetDocumentCatalogs } from "@/api/budget.api";
import { fetchGastos } from "@/api/gastos.api";
import { fetchRequisiciones } from "@/api/requisiciones.api";
import { fetchVales } from "@/api/vales.api";
import { fetchViaticos } from "@/api/viaticos.api";
import { mapBudgetActionDocuments } from "@/features/budget/budgetActionDocuments";
import type { BudgetActionSourceError } from "@/interfaces/budgetActionDocument.interface";

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "No fue posible cargar la información.";
};

export const useBudgetActionDocumentsQuery = (enabled = true) => {
  const [
    requisicionesQuery,
    valesQuery,
    gastosQuery,
    viaticosQuery,
    catalogsQuery,
  ] = useQueries({
    queries: [
      {
        queryKey: ["requisiciones"],
        queryFn: fetchRequisiciones,
        enabled,
        staleTime: 1000 * 60 * 5,
      },
      {
        queryKey: ["vales"],
        queryFn: fetchVales,
        enabled,
        staleTime: 1000 * 60 * 5,
      },
      {
        queryKey: ["gastos"],
        queryFn: fetchGastos,
        enabled,
        staleTime: 1000 * 60 * 5,
      },
      {
        queryKey: ["viaticos"],
        queryFn: fetchViaticos,
        enabled,
        staleTime: 1000 * 60 * 5,
      },
      {
        queryKey: ["budget", "document-catalogs"],
        queryFn: fetchBudgetDocumentCatalogs,
        enabled,
        staleTime: 1000 * 60 * 5,
      },
    ],
  });

  const data = useMemo(
    () =>
      mapBudgetActionDocuments(
        {
          requisiciones: requisicionesQuery.data ?? [],
          vales: valesQuery.data ?? [],
          gastos: gastosQuery.data ?? [],
          viaticos: viaticosQuery.data ?? [],
        },
        catalogsQuery.data,
      ),
    [
      catalogsQuery.data,
      gastosQuery.data,
      requisicionesQuery.data,
      valesQuery.data,
      viaticosQuery.data,
    ],
  );

  const sourceErrors = useMemo<BudgetActionSourceError[]>(() => {
    const sources = [
      {
        type: "requisicion" as const,
        label: "Requisiciones",
        query: requisicionesQuery,
      },
      {
        type: "vale" as const,
        label: "Vales",
        query: valesQuery,
      },
      {
        type: "gasto" as const,
        label: "Gastos",
        query: gastosQuery,
      },
      {
        type: "viatico" as const,
        label: "Viáticos",
        query: viaticosQuery,
      },
    ];

    return sources
      .filter(({ query }) => query.isError)
      .map(({ type, label, query }) => ({
        type,
        label,
        message: getErrorMessage(query.error),
      }));
  }, [gastosQuery, requisicionesQuery, valesQuery, viaticosQuery]);

  const refetchAll = async () => {
    await Promise.all([
      requisicionesQuery.refetch(),
      valesQuery.refetch(),
      gastosQuery.refetch(),
      viaticosQuery.refetch(),
      catalogsQuery.refetch(),
    ]);
  };

  return {
    data,
    sourceErrors,
    catalogError: catalogsQuery.isError
      ? getErrorMessage(catalogsQuery.error)
      : null,
    isCatalogLoading: catalogsQuery.isLoading,
    hasGeneralStatuses: Boolean(catalogsQuery.data),
    isLoading:
      requisicionesQuery.isLoading ||
      valesQuery.isLoading ||
      gastosQuery.isLoading ||
      viaticosQuery.isLoading,
    isFetching:
      requisicionesQuery.isFetching ||
      valesQuery.isFetching ||
      gastosQuery.isFetching ||
      viaticosQuery.isFetching ||
      catalogsQuery.isFetching,
    refetchAll,
  };
};

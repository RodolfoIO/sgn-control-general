import { fetchGastos } from "@/api/gastos.api";
import { gastosParse } from "@/helpers/gastosParse";
import type { CategoriaGasto } from "@/interfaces/budgetInfo.interface";
import { useQuery } from "node_modules/@tanstack/react-query/build/modern/useQuery";

export const useGastosQuery = (categorias: CategoriaGasto[]) => {
    return useQuery({
      queryKey: ["gastos"],
      queryFn: fetchGastos,
      enabled: categorias.length > 0,
      select: (data) => gastosParse(data, categorias),
      staleTime: 1000 * 60 * 30,
    });
  };

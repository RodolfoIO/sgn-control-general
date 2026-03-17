import { useQuery } from "@tanstack/react-query";
import { fetchVales } from "@/api/vales.api";
import { valeParse } from "@/helpers/valesParse";
import type { EstadoVale } from "@/interfaces/budgetInfo.interface";

export const useValesQuery = (estados: EstadoVale[]) => {
  return useQuery({
    queryKey: ["vales"],
    queryFn: fetchVales,
    enabled: estados.length > 0,
    select: (data) => valeParse(data, estados),
    staleTime: 1000 * 60 * 5,
  });
};
import { useQuery } from "@tanstack/react-query";
import { fetchIngresos } from "@/api/ingresos.api";

export const useIngresosQuery = () => {
  return useQuery({
    queryKey: ["ingresos"],
    queryFn: fetchIngresos,
    staleTime: 1000 * 60 * 120,
  });
};
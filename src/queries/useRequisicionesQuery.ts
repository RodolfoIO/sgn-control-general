import { useQuery } from "@tanstack/react-query";
import { fetchRequisiciones } from "@/api/requisiciones.api";
import { requisitionParse } from "@/helpers/requisitionParse";
import type { EstadoRequisiciones } from "@/interfaces/budgetInfo.interface";

export const useRequisicionesQuery = (
  estados: EstadoRequisiciones[]
) => {
  return useQuery({
    queryKey: ["requisiciones"],
    queryFn: fetchRequisiciones,
    select: (data) => requisitionParse(data, estados),
    staleTime: 1000 * 60 * 5, // 5 minutos cache
  });
};
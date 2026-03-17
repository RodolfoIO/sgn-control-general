import { fetchViaticos } from "@/api/viaticos.api";
import { viaticoParse } from "@/helpers/viaticoParse";
import type { EstadoViatico } from "@/interfaces/budgetInfo.response";
import { useQuery } from "@tanstack/react-query";

export const useViaticosQuery = (estados: EstadoViatico[]) => {
    return useQuery({
      queryKey: ["viaticos"],
      queryFn: fetchViaticos,
      enabled: estados.length > 0,
      select: (data) => viaticoParse(data, estados),
      staleTime: 1000 * 60 * 30,
    });
  };
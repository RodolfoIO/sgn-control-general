import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import {
  deleteAcceso,
  fetchAccesos,
  fetchAccesosCatalogos,
  saveAcceso,
} from "@/api/accesos.api";
import type { AccesoFormInput } from "@/interfaces/buttonAccess.interface";

const ACCESOS_KEY = ["accesos"] as const;
const HOME_ACCESS_KEY = ["access"] as const;

const invalidateAccessQueries = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ACCESOS_KEY });
  void queryClient.invalidateQueries({ queryKey: HOME_ACCESS_KEY });
};

export const useAccesosManagementQuery = () => {
  return useQuery({
    queryKey: [...ACCESOS_KEY, "management"],
    queryFn: fetchAccesos,
    staleTime: 1000 * 60 * 5,
  });
};

export const useAccesosCatalogosQuery = () => {
  return useQuery({
    queryKey: [...ACCESOS_KEY, "catalogos"],
    queryFn: fetchAccesosCatalogos,
    staleTime: 1000 * 60 * 60,
  });
};

export const useSaveAccesoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: AccesoFormInput) => saveAcceso(input),
    onSuccess: () => invalidateAccessQueries(queryClient),
  });
};

export const useDeleteAccesoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteAcceso(id),
    onSuccess: () => invalidateAccessQueries(queryClient),
  });
};

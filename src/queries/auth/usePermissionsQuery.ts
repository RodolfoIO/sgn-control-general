import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAllPermissions, getPermissionsByRoleAndArea, savePermissions } from "@/api/auth/permissions.api";

export const usePermissionsByRoleAndAreaQuery = (rol: string, area: string) => {
  return useQuery({
    queryKey: ["permissions", rol, area],
    queryFn: () => getPermissionsByRoleAndArea(rol, area),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });
};

export const useAllPermissionsQuery = () => {
  return useQuery({
    queryKey: ["permissions"],
    queryFn: () => getAllPermissions(),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });
};

export const useSavePermissionsMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: savePermissions,

    onSuccess: (_, variables) => {
      const pageId = variables[0]?.pagina_id;

      queryClient.invalidateQueries({
        queryKey: ["permissions", pageId],
      });
    },
  });
};
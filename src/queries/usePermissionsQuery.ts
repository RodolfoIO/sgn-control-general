import { getPermissions } from "@/api/permissions.api";
import { useQuery } from "@tanstack/react-query";

export const usePermissionsQuery = (page: string, rol: string, area: string) => {
  return useQuery({
    queryKey: ["permissions", page, rol, area],
    queryFn: () => getPermissions(page, rol, area),
    staleTime: 1000 * 60 * 5,
  });
}
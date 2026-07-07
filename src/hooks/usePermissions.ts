import type { AuthUser } from "@/store/auth.store";
import { usePermissionStore } from "@/store/permissions.store";

export const useGetPermissionsByPage = (
  page: string,
  user: AuthUser | null
) => {

  const permission = usePermissionStore(state =>
      state.permissions.find(p => p.pagina === page)
  );

  if (!user)
      return {
          canView: false,
          canEdit: false,
          canDelete: false,
      };

  if (user.rol === "heroe")
      return {
          canView: true,
          canEdit: true,
          canDelete: true,
      };

  return {
      canView: permission?.permiso_ver ?? false,
      canEdit: permission?.permiso_editar ?? false,
      canDelete: permission?.permiso_eliminar ?? false,
  };
};
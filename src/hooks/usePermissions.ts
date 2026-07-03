import { usePermissionsQuery } from "@/queries/usePermissionsQuery";
import type { AuthUser } from "@/store/auth.store";

export const usePermissions = (page: string, user: AuthUser | null) => {
  if (!user) {
    return {
      canView: false,
      canEdit: false,
      canDelete: false,
    };
  }
  const { rol, area } = user;
  if (rol === "heroe") {
    return {
      canView: true,
      canEdit: true,
      canDelete: true,
    };
  }
  const { data } = usePermissionsQuery(page, rol, area);
  const { permiso_ver, permiso_editar, permiso_eliminar } = data || {};
  return {
    canView: permiso_ver,
    canEdit: permiso_editar,
    canDelete: permiso_eliminar,
  };
};

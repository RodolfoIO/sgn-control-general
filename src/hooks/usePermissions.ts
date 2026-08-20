import type { AuthUser } from "@/store/auth.store";
import { usePermissionStore } from "@/store/permissions.store";
import {
  ADMIN_ROLE,
  HERO_ROLE,
  PAGE_PERMISSIONS,
} from "@/constants/pagePermissions";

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

  if (user.rol === HERO_ROLE)
      return {
          canView: true,
          canEdit: true,
          canDelete: true,
      };

  // Los administradores gestionan el cronograma, pero los informes de visita
  // quedan fuera de su alcance aunque exista un permiso antiguo en la base.
  if (user.rol === ADMIN_ROLE && page === PAGE_PERMISSIONS.travelReports)
      return {
          canView: false,
          canEdit: false,
          canDelete: false,
      };

  if (user.rol === ADMIN_ROLE && page === PAGE_PERMISSIONS.travelSchedule)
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

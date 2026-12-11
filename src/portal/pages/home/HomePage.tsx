import NoPermission from "@/components/NoPermission";

import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import ButtonGridAccess from "./components/ButtonGridAccess";




export function HomePage() {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("accesos", user);
  const { canEdit: canManageAccesses } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.accessManagement,
    user,
  );
  
  if (!canView || !user) {
    return (
      <NoPermission />
    );
  }
  
  return (
    <ButtonGridAccess user={user} canManageAccesses={canManageAccesses} />
  );
}

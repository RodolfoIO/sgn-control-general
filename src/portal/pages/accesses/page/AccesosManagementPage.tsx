import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { AccesosManager } from "../components/AccesosManager";

const AccesosManagementPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.accessManagement,
    user,
  );

  if (!canView) {
    return <NoPermission />;
  }

  return <AccesosManager canEdit={canEdit} canDelete={canDelete} />;
};

export default AccesosManagementPage;

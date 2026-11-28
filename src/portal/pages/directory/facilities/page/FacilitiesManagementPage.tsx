import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { FacilitiesManager } from "../components/FacilitiesManager";

const FacilitiesManagementPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.facilityManagement,
    user,
  );

  if (!canView) {
    return <NoPermission />;
  }

  return <FacilitiesManager canEdit={canEdit} canDelete={canDelete} />;
};

export default FacilitiesManagementPage;

import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { FacilityAreasManager } from "../components/FacilityAreasManager";

const FacilityAreasPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.facilityAreaManagement,
    user,
  );

  if (!canView) return <NoPermission />;

  return <FacilityAreasManager canEdit={canEdit} canDelete={canDelete} />;
};

export default FacilityAreasPage;

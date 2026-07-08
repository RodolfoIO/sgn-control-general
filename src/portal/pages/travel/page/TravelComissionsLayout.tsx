import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { Outlet } from "react-router";

const TravelComissionsLayout = () => {
    const user = useAuthStore((state) => state.user);
  const { canView, canEdit } = useGetPermissionsByPage("colaboradores", user);

  if (!canView) {
    return <NoPermission />;
  }
  return (
    <Outlet />
  )
}

export default TravelComissionsLayout
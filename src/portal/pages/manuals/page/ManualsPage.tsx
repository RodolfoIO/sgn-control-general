import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { Outlet } from "react-router"

const ManualsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("reportes manuales mantenimiento funcional", user);
  console.log("Manual page")

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  return (
    <div>
        <Outlet />
    </div>
  )
}

export default ManualsPage
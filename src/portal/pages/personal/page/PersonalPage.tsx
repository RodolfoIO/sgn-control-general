import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { Outlet } from "react-router"

const PersonalPage = () => {  
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("colaboradores", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  return (
    <div className="min-h-full p-4">
        <Outlet />
    </div>
  )
}

export default PersonalPage
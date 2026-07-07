import { useAuthStore } from "@/store/auth.store";

import NoPermission from "@/components/NoPermission";
import PermissionsComponent from "@/auth/register/components/PermissionsComponent";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";

const AuthorizationPage = () => {
  const user = useAuthStore((state) => state.user);
  let { canView } = useGetPermissionsByPage("autorizaciones", user);

  if (!canView) {
    return <NoPermission />;
  }

  return <PermissionsComponent />;
};

export default AuthorizationPage;

import NoPermission from "@/components/NoPermission";

import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import ButtonGridAccess from "./components/ButtonGridAccess";




export function HomePage() {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("accesos", user);
  
  if (!canView || !user) {
    return (
      <NoPermission />
    );
  }
  
  return (
    <ButtonGridAccess user={user} />
  );
}
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";

interface PermissionRouteProps {
  page: string;
  children: React.ReactNode;
}

export const PermissionRoute = ({ page, children }: PermissionRouteProps) => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage(page, user);

  if (!canView) {
    return <NoPermission />;
  }

  return children;
};

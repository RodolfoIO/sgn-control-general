import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { Outlet } from "react-router";

const ResultsByRegionPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("informe de resultados", user);

  if (!canView) {
    return <NoPermission />;
  }

  return (
    <Outlet />
  );
};

export default ResultsByRegionPage;

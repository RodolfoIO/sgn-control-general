
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";

const ManualsRegionPage = () => {
  
  const user = useAuthStore((state) => state.user);
  let { canView } = useGetPermissionsByPage("reportes manuales mantenimiento funcional", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  
  return (
    <ManualsRegionPage />
  );
};

export default ManualsRegionPage;

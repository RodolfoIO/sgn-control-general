
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import ManualsFacilityInfoReport from "../components/ManualsFacilityInfoReport";

const ManualsFacityPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("reportes manuales mantenimiento funcional", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  
  return (
    <ManualsFacilityInfoReport />
  );
};

export default ManualsFacityPage;

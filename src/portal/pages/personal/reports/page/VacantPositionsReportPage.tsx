import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { VacantPositionsReport } from "../components/VacantPositionsReport";

const VacantPositionsReportPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.personalReports,
    user,
  );

  if (!canView) {
    return <NoPermission />;
  }

  return <VacantPositionsReport canDelete={canDelete} />;
};

export default VacantPositionsReportPage;

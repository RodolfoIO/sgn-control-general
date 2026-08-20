import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { JobTitlesManager } from "../components/JobTitlesManager";

const JobTitlesPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.jobTitles,
    user,
  );

  if (!canView) {
    return <NoPermission />;
  }

  return <JobTitlesManager canEdit={canEdit} canDelete={canDelete} />;
};

export default JobTitlesPage;

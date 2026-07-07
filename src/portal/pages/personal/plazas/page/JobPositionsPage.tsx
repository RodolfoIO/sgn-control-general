import { CreatePositionForm } from "../components/CreatePositionForm"
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobTitleQuery } from "@/queries/personal/useJobTitleQuery";
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";

const JobPositionsPage = () => {
  
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("plazas", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }

    const { data: facilities = [] } = useFacilitiesQuery();

    const { data: jobTitles = [] } = useJobTitleQuery();
    
  return (
    <main className="min-h-screen">
      <div className="container mx-auto py-10 px-4">
        <CreatePositionForm instalaciones={facilities} puestos={jobTitles} />
      </div>
    </main>
  )
}

export default JobPositionsPage
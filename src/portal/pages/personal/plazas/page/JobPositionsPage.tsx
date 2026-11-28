import { CreatePositionForm } from "../components/CreatePositionForm"
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";

const JobPositionsPage = () => {
  
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage("plazas", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
    
  return (
    <main className="min-h-screen">
      <div className="container mx-auto py-10 px-4">
        <CreatePositionForm canDelete={canDelete} canEdit={canEdit} />
      </div>
    </main>
  )
}

export default JobPositionsPage

import "@/index.css";
import CollaboratorProfile from "../components/CollaboratorProfile";
import { useParams } from "react-router";
import { NewCollaboratorForm } from "../components/NewCollaboratorForm";
import { useAuthStore } from "@/store/auth.store";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import NoPermission from "@/components/NoPermission";

export default function CollaboratorPage() {
  const user = useAuthStore((state) => state.user);

  const id = useParams().id;

  let { canView, canEdit, canDelete } = useGetPermissionsByPage("colaboradores", user);
  
  if (id === user?.colaborador_id) {
    canView = true;
    canEdit = true;
  };

  if (!canView) {
    return <NoPermission />;
  }

  return (
    <div className="flex h-screen">
      {/* Main content */}
      <main className="flex-1 min-w-0">
        {id === "new" ? (
          <NewCollaboratorForm />
        ) : (
          <CollaboratorProfile canEdit={canEdit} canDelete={canDelete} id={id ?? ""} />
        )}
      </main>
    </div>
  );
}

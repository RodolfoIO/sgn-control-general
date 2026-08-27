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

  const permissions = useGetPermissionsByPage("colaborador", user);
  const isOwnProfile = Boolean(
    id && user?.colaborador_id && id === user.colaborador_id,
  );
  const canView = permissions.canView || isOwnProfile;
  const canEdit = permissions.canEdit || isOwnProfile;
  const canDelete = permissions.canDelete;

  if (!canView) {
    return <NoPermission />;
  }

  return (
    <div className="flex">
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

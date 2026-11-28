
import { useAuthStore } from "@/store/auth.store";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import NoPermission from "@/components/NoPermission";
import CollaboratorsComponent from "../components/CollaboratorsComponent";

export const CollaboratorsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    "colaboradores",
    user,
  );

  if (!canView) {
    return <NoPermission />;
  }
  
  return (
    <>
      <CollaboratorsComponent canEdit={canEdit} canDelete={canDelete} />
    </>
  );
};

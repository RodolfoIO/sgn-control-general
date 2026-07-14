
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import EstadoCuenta from "./components/EstadoCuenta";

export const BudgetPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("estado de cuenta", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  

  return (
      <EstadoCuenta />
  );
};

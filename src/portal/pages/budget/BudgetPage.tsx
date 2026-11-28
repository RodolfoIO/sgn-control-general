
import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import EstadoCuenta from "./components/EstadoCuenta";

export const BudgetPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage(PAGE_PERMISSIONS.budgetAccount, user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  

  return (
      <EstadoCuenta />
  );
};

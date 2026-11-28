import NoPermission from "@/components/NoPermission";
import { ADMIN_ROLE, HERO_ROLE } from "@/constants/pagePermissions";
import { useAuthStore } from "@/store/auth.store";

/**
 * Páginas reservadas a administración. Es el mismo criterio que `agentes.es_administrador()`
 * en la base, que es la barrera real.
 */
export const AdministrationRoute = ({ children }: { children: React.ReactNode }) => {
  const rol = useAuthStore((state) => state.user?.rol)?.trim().toLowerCase();

  if (rol !== HERO_ROLE && rol !== ADMIN_ROLE) {
    return <NoPermission />;
  }

  return children;
};

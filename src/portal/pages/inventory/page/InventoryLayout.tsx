import NoPermission from "@/components/NoPermission";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { ClipboardList, LayoutDashboard, PackageSearch, Wrench } from "lucide-react";
import { NavLink, Outlet } from "react-router";

const baseLink =
  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors";

const InventoryLayout = () => {
  const user = useAuthStore((state) => state.user);
  const assets = useGetPermissionsByPage(PAGE_PERMISSIONS.inventoryAssets, user);
  const vouchers = useGetPermissionsByPage(
    PAGE_PERMISSIONS.inventoryVouchers,
    user,
  );
  const maintenance = useGetPermissionsByPage(
    PAGE_PERMISSIONS.inventoryMaintenance,
    user,
  );

  if (!assets.canView && !vouchers.canView && !maintenance.canView) {
    return <NoPermission />;
  }

  const links = [
    assets.canView && {
      to: "/home/inventario",
      label: "Resumen",
      icon: LayoutDashboard,
      end: true,
    },
    assets.canView && {
      to: "/home/inventario/bienes",
      label: "Bienes",
      icon: PackageSearch,
      end: false,
    },
    vouchers.canView && {
      to: "/home/inventario/vales",
      label: "Vales",
      icon: ClipboardList,
      end: false,
    },
    maintenance.canView && {
      to: "/home/inventario/mantenimientos",
      label: "Mantenimientos",
      icon: Wrench,
      end: false,
    },
  ].filter((link) => Boolean(link));

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6">
      <header className="space-y-4">
        <div>
          <p className="text-sm font-medium text-primary">
            Control de bienes muebles y activos fijos
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Inventario</h1>
          <p className="text-sm text-muted-foreground">
            Consulta la situación, traslados e historial técnico de los bienes.
          </p>
        </div>
        <nav
          className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1"
          aria-label="Secciones de inventario"
        >
          {links.map((link) => {
            if (!link) return null;
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `${baseLink} ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {link.label}
              </NavLink>
            );
          })}
        </nav>
      </header>
      <Outlet />
    </section>
  );
};

export default InventoryLayout;

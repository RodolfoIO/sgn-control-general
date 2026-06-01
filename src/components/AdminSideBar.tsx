import {
  ArmchairIcon,
  BuildingIcon,
  LinkIcon,
  NotebookIcon,
  PiggyBankIcon,
  PlaneTakeoff,
  ShoppingCartIcon,
  TicketIcon,
  UsersIcon,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link } from "react-router";
import { UserAvatar } from "./UserAvatar";
import { useAuthStore } from "@/store/auth.store";
import { useMemo } from "react";

// Menu items.
const items = [
  {
    title: "Accesos",
    url: "/home",
    icon: LinkIcon,
  },
  {
    title: "Tickets",
    url: "/home/tickets",
    icon: TicketIcon,
    roles: ["coordinador", "auxiliar", "director"],
    areas: ["finaciera", "infraestructura", "administrativa", "piscinas", "direccion regional"],
  },
  {
    title: "Instalaciones",
    url: "/home/instalaciones",
    icon: BuildingIcon,
  },
  {
    title: "Requisiciones",
    url: "#",
    icon: ShoppingCartIcon,
    roles: ["coordinador"],
    areas: ["finaciera", "infraestructura", "administrativa", "piscinas"],
  },
  {
    title: "Presupuesto",
    url: "/home/presupuesto",
    icon: PiggyBankIcon,
    roles: ["coordinador"],
    areas: ["finaciera", "infraestructura", "administrativa", "piscinas"],
  },
  {
    title: "Viaticos",
    url: "#",
    icon: PlaneTakeoff,
    roles: ["coordinador", "director"],
    areas: ["finaciera", "infraestructura", "administrativa", "piscinas", "direccion regional"],
  },
  {
    title: "Personal",
    url: "/home/personal",
    icon: UsersIcon,
    roles: ["coordinador","auxiliar"],
    areas: ["desarrollo humano"],
  },
  {
    title: "Inventarios",
    url: "#",
    icon: ArmchairIcon,
    roles: ["coordinador","auxiliar"],
    areas: ["finaciera"],
  },
  {
    title: "Manuales de Mantenimiento Funcional",
    url: "/home/manuales",
    icon: NotebookIcon,
    roles: ["coordinador","auxiliar", "director"],
    areas: ["infraestructura", "piscinas", "direccion regional", "instalacion deportiva"],
  },
  {
    title: "Registro de Usuarios",
    url: "/home/registro",
    icon: UsersIcon,
    roles: ["superadmin"],
  }
];

export const AdminSidebar = () => {
  const user = useAuthStore((state) => state.user);
  const { open } = useSidebar();

  const allowedItems = useMemo(() => {
    // Si es héroe → acceso total
    if (user?.rol === "heroe" || user?.rol === "admin") {
      return items;
    }

    return items.filter((item) => {
      // Si no tiene restricciones => visible para todos
      if (!item.roles && !item.areas) return true;

      // Si no hay usuario => no mostrar
      if (!user) return false;

      // validar rol
      const hasRole = item.roles
        ? item.roles.includes(user.rol)
        : true;

      // validar área
      const hasArea = item.areas
        ? item.areas.includes(user.area)
        : true;

      // Debe cumplir ambos
      return hasRole && hasArea;
    });
  }, [user]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center">
        <h1 className="text-lg font-semibold text-center">
          {
            open ? "Subgerencia de Gestión Nacional" : "SGN"
          }
        </h1>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {allowedItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <Link to={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
      {user && <UserAvatar user={user} />}
      </SidebarFooter>
    </Sidebar>
  );
};

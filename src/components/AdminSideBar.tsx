import {
  BriefcaseBusiness,
  BuildingIcon,
  CalendarIcon,
  ChartAreaIcon,
  ChevronRight,
  LinkIcon,
  NotebookIcon,
  TicketIcon,
  UsersIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./ui/collapsible";
import { usePermissionStore } from "@/store/permissions.store";
import type { PermissionResponse } from "@/interfaces/permissions.response";
import {
  ADMIN_ROLE,
  HERO_ROLE,
  PAGE_PERMISSIONS,
} from "@/constants/pagePermissions";

interface MenuItem {
  name: string;
  title: string;
  url: string;
  icon: LucideIcon;
  requiresPermission?: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

// Menu items.
const menuGroups: MenuGroup[] = [
  {
    title: "General",
    items: [
      {
        name: "accesos",
        title: "Accesos",
        url: "/home",
        icon: LinkIcon,
      },
      {
        name: "tickets",
        title: "Tickets",
        url: "/home/tickets",
        icon: TicketIcon,
      },
    ],
  },

  {
    title: "Directorio SGN",
    items: [
      {
        name: "directorio",
        title: "Instalaciones",
        url: "/home/directorio/instalaciones",
        icon: BuildingIcon,
      },
      {
        name: "directorio de colaboradores",
        title: "Colaboradores",
        url: "/home/directorio/colaboradores",
        icon: UsersIcon,
        requiresPermission: false,
      },
    ],
  },

  {
    title: "Presupuesto",
    items: [
      {
        name: "estado de cuenta",
        title: "Estado de cuenta",
        url: "/home/presupuesto",
        icon: ChartAreaIcon,
      },
    ],
  },

  {
    title: "Personal",
    items: [
      {
        name: "colaboradores",
        title: "Colaboradores",
        url: "/home/personal/colaboradores",
        icon: UsersIcon,
      },
      {
        name: "plazas",
        title: "Plazas",
        url: "/home/personal/plazas",
        icon: BuildingIcon,
      },
      {
        name: PAGE_PERMISSIONS.jobTitles,
        title: "Puestos",
        url: "/home/personal/puestos",
        icon: BriefcaseBusiness,
      },
      {
        name: PAGE_PERMISSIONS.personalReports,
        title: "Reportes",
        url: "/home/personal/reportes",
        icon: NotebookIcon,
      },
    ],
  },

  {
    title: "Mantenimiento",
    items: [
      {
        name: PAGE_PERMISSIONS.maintenanceReports,
        title: "Reportes",
        url: "/home/manuales/reportes",
        icon: NotebookIcon,
      },
      {
        name: "programacion manuales mantenimiento funcional",
        title: "Programación",
        url: "/home/manuales/programacion",
        icon: CalendarIcon,
      },
      {
        name: PAGE_PERMISSIONS.maintenanceSchedule,
        title: "Cronograma",
        url: "/home/manuales/cronograma",
        icon: NotebookIcon,
      },
    ],
  },

  {
    title: "Administración",
    items: [
      {
        name: "registro de usuarios",
        title: "Registro de Usuarios",
        url: "/home/registro",
        icon: UsersIcon,
      },
      {
        name: "autorizaciones",
        title: "Autorizaciones",
        url: "/home/autorizaciones",
        icon: LinkIcon,
      },
    ],
  },
  {
    title: "Visitas",
    items: [
      {
        name: PAGE_PERMISSIONS.travelReports,
        title: "Informes de visita",
        url: "/home/visitas/informes",
        icon: BriefcaseBusiness,
      },
      {
        name: PAGE_PERMISSIONS.travelSchedule,
        title: "Cronograma de reportes",
        url: "/home/visitas/cronograma",
        icon: CalendarIcon,
      },
    ],
  },

  {
    title: "Resultados",
    items: [
      {
        name: "informe de resultados",
        title: "Informe de resultados",
        url: "/home/resultados",
        icon: NotebookIcon,
      },
    ],
  },
];

const accessPages = (
  menuGroups: MenuGroup[],
  permissions: PermissionResponse[],
) => {
  const permissionMap = new Map(permissions.map((p) => [p.pagina, p]));

  return menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        return (
          item.requiresPermission === false ||
          permissionMap.get(item.name)?.permiso_ver
        );
      }),
    }))
    .filter((group) => group.items.length > 0);
};

export const AdminSidebar = () => {
  const user = useAuthStore((state) => state.user);
  const { open } = useSidebar();

  const { permissions } = usePermissionStore((state) => state);

  const allowedGroups = useMemo(() => {
    if (!user) return [];
    if (user.rol === HERO_ROLE) return menuGroups;
    if (user.rol === ADMIN_ROLE) {
      return menuGroups
        .map((group) => ({
          ...group,
          items: group.items.filter(
            (item) => item.name !== PAGE_PERMISSIONS.travelReports,
          ),
        }))
        .filter((group) => group.items.length > 0);
    }
    return accessPages(menuGroups, permissions);
  }, [user, permissions]);

  if (!user) {
    return (
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center">
          <h1 className="text-xl font-semibold text-center">
            {open ? "Subgerencia de Gestión Nacional" : "SGN"}
          </h1>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>General</SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link to="/home/tickets">
                      <TicketIcon />
                      <span>Tickets</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <UserAvatar user={user} />
        </SidebarFooter>
      </Sidebar>
    );
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center">
        <h1 className="text-xl font-semibold text-center">
          {open ? "Subgerencia de Gestión Nacional" : "SGN"}
        </h1>
      </SidebarHeader>

      <SidebarContent>
        {allowedGroups.map((group) => {
          const hasItems = group.items.length > 0;

          return (
            <Collapsible
              key={group.title}
              defaultOpen={false}
              className="group/collapsible"
            >
              <SidebarGroup>
                <CollapsibleTrigger
                  asChild
                  disabled={!hasItems}
                  className="text-xl"
                >
                  <SidebarGroupLabel
                    className={`flex items-center justify-between cursor-pointer hover:bg-accent rounded-md px-2 py-2 transition-colors ${
                      !hasItems ? "opacity-50 cursor-default" : ""
                    }`}
                  >
                    <span>{group?.title}</span>

                    {hasItems && (
                      <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                    )}
                  </SidebarGroupLabel>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group?.items.map((item) => (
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
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        <UserAvatar user={user} />
      </SidebarFooter>
    </Sidebar>
  );
};

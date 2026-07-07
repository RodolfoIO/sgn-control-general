import {
  BuildingIcon,
  CalendarIcon,
  ChartAreaIcon,
  ChevronRight,
  LinkIcon,
  NotebookIcon,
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./ui/collapsible";
import { usePermissionStore } from "@/store/permissions.store";
import type { PermissionResponse } from "@/interfaces/permissions.response";

interface MenuItem {
  name: string;
  title: string;
  url: string;
  icon: React.ComponentType<any>;
  roles?: string[];
  areas?: string[];
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
  roles?: string[];
  areas?: string[];
}

// Menu items.
const menuGroups = [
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
        roles: ["coordinador", "auxiliar", "director"],
        areas: [
          "financiera",
          "infraestructura",
          "administrativa",
          "piscinas",
          "direccion regional",
          "tecnica",
        ],
      },
    ],
  },

  {
    title: "Instalaciones",
    items: [
      {
        name: "directorio",
        title: "Directorio",
        url: "/home/instalaciones",
        icon: BuildingIcon,
      },
    ],
  },

  {
    title: "Presupuesto",
    roles: ["coordinador"],
    areas: ["financiera"],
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
    roles: ["coordinador", "auxiliar"],
    areas: ["desarrollo humano"],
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
        name: "reportes de personal",
        title: "Reportes",
        url: "/home/personal/reportes",
        icon: NotebookIcon,
        roles: ["coordinador"],
      },
    ],
  },

  {
    title: "Mantenimiento",
    roles: ["coordinador", "auxiliar", "director", "administrador"],
    areas: [
      "infraestructura",
      "piscinas",
      "direccion regional",
      "instalacion deportiva",
    ],
    items: [
      {
        name: "reportes manuales mantenimiento funcional",
        title: "Reportes",
        url: "/home/manuales/reportes",
        icon: NotebookIcon,
        roles: [
          "director",
          "coordinador",
          "administrador",
          "auxiliar",
          "tecnico",
        ],
        areas: [
          "infraestructura",
          "piscinas",
          "direccion regional",
          "instalacion deportiva",
        ],
      },
      {
        name: "programacion manuales mantenimiento funcional",
        title: "Programación",
        url: "/home/manuales/programacion",
        icon: CalendarIcon,
      },
      {
        name: "cronograma manuales mantenimiento funcional",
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
        roles: ["superadmin"],
      },
      {
        name: "autorizaciones",
        title: "Autorizaciones",
        url: "/home/autorizaciones",
        icon: LinkIcon,
        roles: ["superadmin"],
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
        return permissionMap.get(item.name)?.permiso_ver;
      }),
    }))
    .filter((group) => group.items.length > 0);
};

const allAccessRoles = ["heroe","admin"]

export const AdminSidebar = () => {
  const user = useAuthStore((state) => state.user);
  const { open } = useSidebar();

  const { permissions } = usePermissionStore((state) => state);

  const allowedGroups = useMemo(() => {
    if (!user) return []
    if (allAccessRoles.includes(user.rol)) return menuGroups;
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

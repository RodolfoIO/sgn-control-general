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

// Menu items.
const menuGroups = [
  {
    title: "General",
    items: [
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
        areas: [
          "finaciera",
          "infraestructura",
          "administrativa",
          "piscinas",
          "direccion regional",
          "tecnica"
        ],
      },
    ],
  },

  {
    title: "Instalaciones",
    items: [
      {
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
        title: "Colaboradores",
        url: "/home/personal/colaboradores",
        icon: UsersIcon,
      },
      {
        title: "Plazas",
        url: "/home/personal/plazas",
        icon: BuildingIcon,
      },
      {
        title: "Reportes",
        url: "/home/personal/reportes",
        icon: NotebookIcon,
        roles: ["coordinador"], // permiso individual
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
        title: "Reportes",
        url: "/home/manuales/reportes",
        icon: NotebookIcon,
        roles: ["director", "coordinador","administrador","auxiliar","tecnico"],
        areas: ["infraestructura", "piscinas", "direccion regional","instalacion deportiva"],
      },
      {
        title: "Programación",
        url: "/home/manuales/programacion",
        icon: CalendarIcon,
      },
      {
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
        title: "Registro de Usuarios",
        url: "/home/registro",
        icon: UsersIcon,
        roles: ["superadmin"],
      },
    ],
  },
];

export const AdminSidebar = () => {
  const user = useAuthStore((state) => state.user);
  const { open } = useSidebar();

  const hasAccess = (
    item: {
      roles?: string[];
      areas?: string[];
    },
    user?: {
      rol: string;
      area: string;
    } | null,
  ) => {
    // admin total
    if (user?.rol === "heroe" || user?.rol === "admin") {
      return true;
    }

    // sin usuario
    if (!user) return false;

    const hasRole = item.roles ? item.roles.includes(user.rol) : true;

    const hasArea = item.areas ? item.areas.includes(user.area) : true;

    return hasRole && hasArea;
  };

  const allowedGroups = useMemo(() => {
    return menuGroups
      .map((group) => {
        // validar grupo
        if (!hasAccess(group, user)) {
          return null;
        }

        // filtrar items internos
        const filteredItems = group.items.filter((item) =>
          hasAccess(item, user),
        );

        // ocultar grupo vacío
        if (filteredItems.length === 0) {
          return null;
        }

        return {
          ...group,
          items: filteredItems,
        };
      })
      .filter((group): group is NonNullable<typeof group> => group !== null);
  }, [user]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center">
        <h1 className="text-xl font-semibold text-center">
          {open ? "Subgerencia de Gestión Nacional" : "SGN"}
        </h1>
      </SidebarHeader>
      <SidebarContent>
        {allowedGroups.map((group) => {
          const hasItems = group?.items.length > 0;

          return (
            <Collapsible
              key={group?.title}
              defaultOpen={false}
              className="group/collapsible"
            >
              <SidebarGroup>
                <CollapsibleTrigger asChild disabled={!hasItems}>
                  <SidebarGroupLabel
                    className={`
                flex items-center justify-between
                cursor-pointer
                hover:bg-accent rounded-md px-2 py-2
                transition-colors
                ${!hasItems ? "opacity-50 cursor-default" : ""}
              `}
                  >
                    <div className="flex items-center text-lg gap-2">
                      <span>{group.title}</span>
                    </div>

                    {hasItems && (
                      <ChevronRight
                        className="
                    h-4 w-4 transition-transform
                    group-data-[state=open]/collapsible:rotate-90
                  "
                      />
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
      <SidebarFooter>{user && <UserAvatar user={user} />}</SidebarFooter>
    </Sidebar>
  );
};

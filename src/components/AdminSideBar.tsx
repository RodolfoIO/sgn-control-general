import {
  ArmchairIcon,
  BuildingIcon,
  LinkIcon,
  Menu,
  MenuIcon,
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
import type { User } from "@/interfaces/user.interface";
import { Button } from "./ui/button";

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
  },
  {
    title: "Presupuesto",
    url: "#",
    icon: PiggyBankIcon,
  },
  {
    title: "Viaticos",
    url: "#",
    icon: PlaneTakeoff,
  },
  {
    title: "Personal",
    url: "#",
    icon: UsersIcon,
  },
  {
    title: "Inventarios",
    url: "#",
    icon: ArmchairIcon,
  },
];

export const AdminSidebar = () => {
  const user: Partial<User> = {
    nombres: "Rodolfo",
    apellidos: "izaguirre",
    correo: "sgn.cdag@gmail.com",
    avatar: "/LOGO-CDAG.png",
  };
  const { open } = useSidebar();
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
              {items.map((item) => (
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
        <UserAvatar user={user} />
      </SidebarFooter>
    </Sidebar>
  );
};

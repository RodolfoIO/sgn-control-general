import { ArmchairIcon, BuildingIcon, LinkIcon, PiggyBankIcon, PlaneTakeoff, ShoppingCartIcon, TicketIcon, UsersIcon } from "lucide-react"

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
} from "@/components/ui/sidebar"
import { Link } from "react-router"
import { UserAvatar } from "./UserAvatar"
import type { User } from "@/interfaces/user.interface"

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
]

export const AdminSidebar = () => {
  const user:Partial<User>= {
    nombres: "Rodolfo",
    apellidos: "izaguirre",
    correo: "sgn.cdag@gmail.com",
    avatar: "/LOGO-CDAG.png",
  }
  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex h-18 items-center justify-center border-b border-gray-200">

        <h1 className="text-2xl text-center">Subgerencia de Gestion Nacional</h1>
        </div>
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
  )
}
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { User } from "@/interfaces/user.interface";
import { supabase } from "@/supabase/client";
import { EllipsisVerticalIcon, LogOutIcon, UserIcon } from "lucide-react";
import { useNavigate } from "react-router";
import { useAuthStore } from "@/store/auth.store";
import { Button } from "./ui/button";

interface Props {
  user: Partial<User> | null;
}

export function UserAvatar({ user }: Props) {
  const { isMobile } = useSidebar();
  const navigate = useNavigate();

  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Error al cerrar sesión:", error.message);
        return;
      }

      // limpiar estado
      logout();

      // limpiar persistencia de zustand
      localStorage.removeItem("auth-storage");

      // redirección
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Error inesperado:", error);
    }
  };
  if (!user) {
    return (
      <Button onClick={handleLogout} variant="outline" size="sm" className="w-full">
        <LogOutIcon className="mr-2 h-4 w-4" />
        Cerrar sesión
      </Button>
    );
  }
  const { nombres, apellidos, avatar, correo, colaborador_id } = user;
  const nombreCompleto = `${nombres} ${apellidos}`;

  return (
          <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-full">
                <AvatarImage src={avatar} alt={nombreCompleto} />
                <AvatarFallback className="rounded-lg">CN</AvatarFallback>
              </Avatar>

              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{nombreCompleto}</span>
                <span className="text-muted-foreground truncate text-xs">
                  {correo}
                </span>
              </div>

              <EllipsisVerticalIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuItem onClick={() => navigate(`/home/personal/colaborador/${colaborador_id}`)}>
              <UserIcon />
              Informacion personal
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout}>
              <LogOutIcon />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

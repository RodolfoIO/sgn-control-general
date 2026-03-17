import { MenuIcon } from "lucide-react";
import { Button } from "./ui/button";
import { useSidebar } from "./ui/sidebar";

interface Props {
  title: string;
}

export const AdminHeader = ({ title }: Props) => {
  if (title === "") title = "Home";
  const { toggleSidebar } = useSidebar();

  return (
      <header className="sticky top-0 z-40 flex items-center justify-center bg-sidebar border-b border-gray-200 px-6 py-4 h-20">
      
      {/* Botón izquierdo */}
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleSidebar}
        className="absolute left-6"
      >
        <MenuIcon className="w-5 h-5" />
      </Button>

      {/* Título centrado real */}
      <h1 className="text-2xl font-semibold capitalize">
        {title.split("/").pop() || "Home"}
      </h1>

    </header>
  );
};

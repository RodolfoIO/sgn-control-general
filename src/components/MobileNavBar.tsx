import { MenuIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

/**
 * Barra superior exclusiva de móvil (`<768px`). El sidebar de escritorio se
 * transforma en un Sheet y sin este disparador queda inaccesible.
 */
export const MobileNavBar = () => {
  const { openMobile, toggleSidebar } = useSidebar();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-sidebar px-4 md:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        onClick={toggleSidebar}
        aria-label="Abrir menú de navegación"
        aria-expanded={openMobile}
        data-testid="mobile-nav-trigger"
      >
        <MenuIcon className="size-5" />
      </Button>

      <span className="text-base font-semibold">SGN</span>
    </header>
  );
};

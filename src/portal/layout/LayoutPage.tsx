import { useAuthInitializer } from "@/auth/AuthInitializer";
import { AdminSidebar } from "@/components/AdminSideBar";
import { MobileNavBar } from "@/components/MobileNavBar";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Outlet } from "react-router";

export const LayoutPage = () => {
  useAuthInitializer();
  return (
    <>
      <div className="min-h-full bg-gray-50 flex">
        <SidebarProvider>
          <AdminSidebar />

          <div className="flex min-w-0 flex-1 flex-col">
            <MobileNavBar />
            <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-8 xl:p-12">
              <ScrollToTop />
              <Outlet />
            </main>
          </div>
        </SidebarProvider>
      </div>
    </>
  );
};

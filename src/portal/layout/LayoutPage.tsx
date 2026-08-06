import { useAuthInitializer } from "@/auth/AuthInitializer";
import { AdminSidebar } from "@/components/AdminSideBar";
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

          <div className="flex-1 flex flex-col">
            <main className="flex-1 p-20">
              <ScrollToTop />
              <Outlet />
            </main>
          </div>
        </SidebarProvider>
      </div>
    </>
  );
};

import { useAuthInitializer } from "@/auth/AuthInitializer";
import { AdminHeader } from "@/components/AdminHeader";
import { AdminSidebar } from "@/components/AdminSideBar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Outlet, useLocation } from "react-router";

export const LayoutPage = () => {
  useAuthInitializer();
  const { pathname } = useLocation();
  return (
    <>
      <div className="min-h-screen bg-gray-50 flex">
        <SidebarProvider>
          <AdminSidebar />

          <div className="flex-1 flex flex-col">
            <AdminHeader title={pathname} />

            <main className="flex-1 p-6">
              <Outlet />
            </main>
          </div>
        </SidebarProvider>
      </div>
    </>
  );
};

import { RouterProvider } from "react-router";
import { appRouter } from "./app.router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/AuthContext";
import { Toaster } from "sonner";

export const SGNControlApp = () => {
  const queryClient = new QueryClient();
  return (
    <>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={appRouter} />
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </>
  );
};

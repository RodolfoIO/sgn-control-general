import { createHashRouter } from "react-router";
import { PublicPage } from "./publicPage/page/PublicPage";
import { LoginPage } from "./auth/login/page/LoginPage";
import { LayoutPage } from "./portal/layout/LayoutPage";
import { HomePage } from "./portal/pages/home/HomePage";
import { TicketsPage } from "./portal/pages/tickets/TicketsPage";
import { BudgetPage } from "./portal/pages/budget/BudgetPage";
import { PublicRoute } from "./auth/PublicRouter";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { ResumePage } from "./portal/pages/manuals/ResumePage";
import UserManagementPage from "./auth/register/page/UserManagementPage";
import PersonalPage from "./portal/pages/personal/page/PersonalPage";

export const appRouter = createHashRouter([
  {
    path: "/",
    element: <PublicPage />,
  },
  {
    path: "/login",
    element: (
      <PublicRoute>
        <LoginPage />
      </PublicRoute>
    ),
  },
  {
    path: "/home",
    element: (
      <ProtectedRoute>
        <LayoutPage />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "tickets",
        element: <TicketsPage />,
      },
      {
        path: "instalaciones",
        element: <PublicPage />,
      },
      {
        path: "presupuesto",
        element: <BudgetPage />,
      },
      {
        path: "manuales",
        element: <ResumePage />,
      },
      {
        path: "registro",
        element: <UserManagementPage />,
      },
      {
        path: "personal",
        element: <PersonalPage />,
      }
    ],
  },
]);
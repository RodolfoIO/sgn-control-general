import { createBrowserRouter } from "react-router";
import { PublicPage } from "./publicPage/page/PublicPage";
import { LoginPage } from "./auth/login/page/LoginPage";
import { LayoutPage } from "./portal/layout/LayoutPage";
import { HomePage } from "./portal/pages/home/HomePage";
import { TicketsPage } from "./portal/pages/tickets/TicketsPage";

export const appRouter = createBrowserRouter([
    {
        path: "/",
        element: <PublicPage />,
    },
    {
        path: "/login",
        element: <LoginPage />
    },
    {
        path: "/home",
        element: <LayoutPage />,
        children: [
            {
                index: true,
                element: <HomePage />
            },
            {
                path: "tickets",
                element: <TicketsPage />
            },
            {
                path: "instalaciones",
                element: <PublicPage />
            }
        ]
    }
])
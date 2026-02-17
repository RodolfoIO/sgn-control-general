import { createBrowserRouter } from "react-router";
import { PublicPage } from "./publicPage/page/PublicPage";
import { LoginPage } from "./auth/login/page/LoginPage";

export const appRouter = createBrowserRouter([
    {
        path: "/",
        element: <PublicPage />,
    },
    {
        path: "/login",
        element: <LoginPage />
    }
])
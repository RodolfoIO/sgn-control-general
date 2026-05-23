import { Navigate } from "react-router";
import { useAuth } from "./AuthContext";

export const PublicRoute = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Cargando...</div>;
  }

  if (user) {
    return <Navigate to="/home" replace />;
  }

  return children;
};
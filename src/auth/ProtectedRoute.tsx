import { Navigate } from "react-router";
import { useAuth } from "./AuthContext";

export const ProtectedRoute = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Cargando credenciales de autenticacion...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};
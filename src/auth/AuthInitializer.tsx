import { useEffect } from "react";
import { supabase } from "@/supabase/client";
import { useAuthStore } from "@/store/auth.store";
import { usePermissionStore } from "@/store/permissions.store";
import { getPermissionsByRoleAndArea } from "@/api/auth/permissions.api";

export const useAuthInitializer = () => {
  const setUser = useAuthStore((state) => state.setUser);
  const setPermissions = usePermissionStore((state) => state.setPermissions);

  useEffect(() => {
    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: perfil, error } = await supabase
        .from("vw_perfil")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error obteniendo perfil:", error);
        return;
      }

      if (!perfil) return;

      const permissions = await getPermissionsByRoleAndArea(
        perfil.rol,
        perfil.area,
      );

      setUser({
        id: user.id,
        correo: user.email ?? "",
        nombres: perfil.nombres,
        apellidos: perfil.apellidos,
        rol: perfil.rol,
        area: perfil.area,
        instalacion: perfil.instalacion,
        region: perfil.region,
        colaborador_id: perfil.colaborador_id,
        es_regional: perfil.es_regional,
        avatar: perfil.avatar ?? "/LOGO-CDAG-MARGEN-CUADRADO.jpg",
      });
      setPermissions(permissions ?? []);
    };

    loadUser();
  }, [setUser, setPermissions]);
};

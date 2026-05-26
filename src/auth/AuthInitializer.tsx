import { useEffect } from "react";
import { supabase } from "@/supabase/client";
import { useAuthStore } from "@/store/auth.store";

export const useAuthInitializer = () => {
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: perfil } = await supabase
        .from("vw_perfil")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (!perfil) return;

      setUser({
        id: user.id,
        correo: user.email ?? "",
        nombres: perfil.nombres,
        apellidos: perfil.apellidos,
        rol: perfil.rol,
        area: perfil.area,
        avatar: perfil.avatar ?? "/LOGO-CDAG.png",
      });
      console.log("perfil:", perfil);
    };

    loadUser();
  }, [setUser]);
};
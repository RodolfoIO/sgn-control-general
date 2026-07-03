import { supabase } from "@/supabase/client";

export const getPermissions = async (page: string, rol: string, area: string) => {
    const { data, error } = await supabase
      .from("vw_acceso_paginas")
      .select("permiso_ver,permiso_editar,permiso_eliminar")
      .eq("pagina", page)
      .eq("rol", rol)
      .eq("area", area)
      .single();
    if (error) throw error;
    if (!data) return { permiso_ver: false, permiso_editar: false, permiso_eliminar: false };
    return data;
  };
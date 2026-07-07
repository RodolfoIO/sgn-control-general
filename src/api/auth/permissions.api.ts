import type { PermissionResponse } from "@/interfaces/permissions.response";
import { supabase } from "@/supabase/client";

export interface SavePermissionDto {
  pagina_id: string;
  rol_id: string;
  area_id: string;

  permiso_ver: boolean;
  permiso_editar: boolean;
  permiso_eliminar: boolean;
}

export const getPermissionsByRoleAndArea = async (
  rol: string,
  area: string,
) => {
  const { data, error } = await supabase
    .from("vw_acceso_paginas")
    .select(
      `
      pagina,
      pagina_id,
      permiso_ver,
      permiso_editar,
      permiso_eliminar
    `,
    )
    .eq("rol", rol)
    .eq("area", area);
  if (error) throw error;
  return data as PermissionResponse[];
};

export const getAllPermissions = async () => {
  const { data, error } = await supabase
    .from("vw_acceso_paginas")
    .select();

  if (error) throw error;

  return data as PermissionResponse[];
};

export const savePermissions = async (permissions: SavePermissionDto[]) => {
  const { data, error } = await supabase
    .schema("autorizacion")
    .from("acceso_paginas")
    .upsert(permissions, {
      onConflict: "pagina_id,rol_id,area_id",
    })
    .select();

  console.log({ data, error });

  if (error) throw error;

  return data;
};

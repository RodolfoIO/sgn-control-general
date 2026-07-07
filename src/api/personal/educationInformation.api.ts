import type { Education } from "@/interfaces/personal/collaborator.interface";
import { supabase } from "@/supabase/client";

export const updateEducation = async (
  payload: Partial<Education>,
): Promise<Education> => {
  const { id, ...rest } = payload;

  const { data, error } = await supabase
    .schema("rrhh")
    .from("informacion_academica")
    .update(rest)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Error al actualizar informacion educativa", error);
    throw error;
  }

  return data as Education;
};

export const createEducation = async (
  payload: Partial<Education>,
  colaborador_id: string,
): Promise<Education> => {
  const {
    id, 
    ...rest
  } = payload;
  const cleanedData = Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [
      key,
      value === "" ? null : value,
    ])
  );
  const { data, error } = await supabase
  .schema("rrhh")
  .from("informacion_academica")
  .insert({
    ...cleanedData,
    colaborador_id,
  })
  .select()
  .single();

  if (error) {
    console.error("Error al crear informacion educativa", error);
    throw error;
  }

  return data as Education;
};

export const deleteEducation = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .schema("rrhh")
    .from("informacion_academica")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error al eliminar informacion educativa", error);
    throw error;
  }

  return true;
};

import type { ContactoEmergencia } from "@/interfaces/personal/collaborator.interface";
import { supabase } from "@/supabase/client";

export const updateEmergencyContact = async (
  payload: Partial<ContactoEmergencia>,
): Promise<ContactoEmergencia> => {
  const { id, ...rest } = payload;

  const { data, error } = await supabase
    .schema("rrhh")
    .from("contacto_emergencia")
    .update(rest)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Error al actualizar contacto de emergencia", error);
    throw error;
  }

  return data as ContactoEmergencia;
};

export const createEmergencyContact = async (
  payload: Partial<ContactoEmergencia>,
  colaborador_id: string,
): Promise<ContactoEmergencia> => {
  const {id, ...rest} = payload;
  const { data, error } = await supabase
    .schema("rrhh")
    .from("contacto_emergencia")
    .insert({
      ...rest,
      colaborador_id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error al crear contacto de emergencia", error);
    throw error;
  }

  return data as ContactoEmergencia;
};

export const deleteEmergencyContact = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .schema("rrhh")
    .from("contacto_emergencia")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error al eliminar contacto de emergencia", error);
    throw error;
  }

  return true;
};
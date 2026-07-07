import type {
  Collaborator,
  Contacto,
} from "@/interfaces/personal/collaborator.interface";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";
import { supabase } from "@/supabase/client";

export const getCollaborators = async (
  id?: string,
): Promise<Collaborator[]> => {
  if (id) {
    const { data, error } = await supabase
      .from("vw_colaboradores")
      .select("*")
      .eq("id", id)
      .single();

        if (error) {
            console.error(`Error fetching collaborator with id ${id} from Supabase:`, error);
            throw new Error("Error fetching collaborator");
        }

    return [data as Collaborator];
  }
  const { data, error } = await supabase
    .from("vw_colaboradores")
    .select("*")
    .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching collaborators from Supabase:", error);
      throw new Error("Error fetching collaborators");
    }

  return data as Collaborator[];
};

export const updatePersonalInformation = async (
  payload: Partial<Collaborator>,
  id: string,
): Promise<Collaborator[]> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("colaboradores")
    .update(payload)
    .eq("id", id)
    .select();

  if (error) console.error("Error al actualizar colaborador", error);

  return data as Collaborator[];
};

export const updateContactInformation = async (
  payload: Partial<Contacto>,
  id: string,
): Promise<Contacto> => {
  let data;
  let error;

  if (payload.id) {
    ({ data, error } = await supabase
      .schema("rrhh")
      .from("contacto")
      .update(payload)
      .eq("id",payload.id)
      .select()
      .single());
  } else {
    ({ data, error } = await supabase
      .schema("rrhh")
      .from("contacto")
      .insert({ ...payload, colaborador_id: id })
      .select()
      .single());
  }

  if (error) {
    console.error("Error al actualizar contacto colaborador", error);
    throw error;
  }

  return data as Contacto;
};

export const createCollaborator = async (
  payload: Partial<Collaborator>,
): Promise<Collaborator[]> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("colaboradores")
    .insert(payload)
    .select();

  if (error) console.error("Error al crear colaborador", error);

  return data as Collaborator[];
};

export const deactivateCollaborator = async (
  colaborador_plaza_id: string,
  payload: Partial<ColaboradorPlaza>,
): Promise<boolean> => {

  const { error } = await supabase
  .schema('rrhh')
  .rpc('registrar_retiro_colaborador', {
    p_id_colaborador_plaza: colaborador_plaza_id,
    p_fecha_fin: payload.fecha_fin,
    p_motivo_retiro: payload.motivo_retiro,
  });

  if (error) {
    console.error("Error al crear colaborador", error)
    return false;
  };

  return true;
};

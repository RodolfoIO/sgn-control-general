import type {
  NewTravelInformData,
  TravelInforms,
} from "@/interfaces/travels/travelInforms.interface";
import { supabase } from "@/supabase/client";

export const createNewInform = async (
  payload: NewTravelInformData,
): Promise<TravelInforms[]> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informes")
    .insert(payload)
    .select();

  if (error) console.error("Error al crear informe de visita", error);

  return data as TravelInforms[];
};

export const getTravelInforms = async (
    informe_id?: string,
): Promise<TravelInforms[]> => {
  if (informe_id) {
    const { data, error } = await supabase
    .schema("visitas")
      .from("informes")
      .select("*")
      .eq("id", informe_id)
      .single();

    if (error) {
      console.error(
        `Error buscando el informe de visita con el id ${informe_id} de Supabase:`,
        error,
      );
      throw new Error("Error fetching travel inform");
    }

    return [data as TravelInforms];
  }
  const { data, error } = await supabase
  .schema("visitas")
    .from("informes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching collaborators from Supabase:", error);
    throw new Error("Error fetching collaborators");
  }

  return data as TravelInforms[];
};

// export const updatePersonalInformation = async (
//   payload: Partial<Collaborator>,
//   id: string,
// ): Promise<Collaborator[]> => {
//   const { data, error } = await supabase
//     .schema("rrhh")
//     .from("colaboradores")
//     .update(payload)
//     .eq("id", id)
//     .select();

//   if (error) console.error("Error al actualizar colaborador", error);

//   return data as Collaborator[];
// };

// export const updateContactInformation = async (
//   payload: Partial<Contacto>,
//   id: string,
// ): Promise<Contacto> => {
//   let data;
//   let error;

//   if (payload.id) {
//     ({ data, error } = await supabase
//       .schema("rrhh")
//       .from("contacto")
//       .update(payload)
//       .eq("id", payload.id)
//       .select()
//       .single());
//   } else {
//     ({ data, error } = await supabase
//       .schema("rrhh")
//       .from("contacto")
//       .insert({ ...payload, colaborador_id: id })
//       .select()
//       .single());
//   }

//   if (error) {
//     console.error("Error al actualizar contacto colaborador", error);
//     throw error;
//   }

//   return data as Contacto;
// };

// export const deactivateCollaborator = async (
//   colaborador_plaza_id: string,
//   payload: Partial<ColaboradorPlaza>,
// ): Promise<boolean> => {
//   const { error } = await supabase
//     .schema("rrhh")
//     .rpc("registrar_retiro_colaborador", {
//       p_id_colaborador_plaza: colaborador_plaza_id,
//       p_fecha_fin: payload.fecha_fin,
//       p_motivo_retiro: payload.motivo_retiro,
//     });

//   if (error) {
//     console.error("Error al crear colaborador", error);
//     return false;
//   }

//   return true;
// };

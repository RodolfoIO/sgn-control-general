import type {
  TravelInform,
  TravelInformFacility,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import { supabase } from "@/supabase/client";

export const createNewInform = async (
  payload: Partial<TravelInform>,
): Promise<TravelInform[]> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informes")
    .insert(payload)
    .select();

  if (error) console.error("Error al crear informe de visita", error);

  return data as TravelInform[];
};

export const createInformFacility = async (
  payload: Partial<TravelInformFacility>,
): Promise<TravelInformFacility[]> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informe_instalaciones")
    .insert(payload)
    .select();

  if (error) console.error("Error al crear informe de instalación", error);

  return data as TravelInformFacility[];
};

export const createInformFacilityReport = async (
  payload: Partial<TravelInformReport>,
): Promise<TravelInformReport> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("reportes")
    .insert(payload)
    .select()
    .single();

  if (error) console.error("Error al crear reporte de instalación", error);

  return data as TravelInformReport;
};

export const updateInformFacilityReport = async (
  payload: TravelInformReport,
): Promise<TravelInformReport> => {
  const {id, ...rest} = payload;
  const { data, error } = await supabase
    .schema("visitas")
    .from("reportes")
    .update(rest)
    .eq("id",id)
    .select()
    .single();

  if (error) console.error("Error al actualizar reporte de instalación", error);

  return data as TravelInformReport;
};

export const getTravelInformFacilityReport = async (informe_instalacion_id: string): Promise<TravelInformReport[]> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("reportes")
    .select("*")
    .eq("informe_instalacion_id",informe_instalacion_id);

  if (error) {
    console.error(
      `Error buscando el reporte del informe de visita de Supabase:`,
      error,
    );
    throw new Error("Error fetching travel inform report inform");
  }
  console.log(data)
  return data;
};

export const getTravelInforms = async (
  colaborador_id?: string
): Promise<TravelInform[]> => {
  let query = supabase
  .from("vw_informe_instalacion_reporte")
  .select(`
    id,
    fecha_elaboracion,
    viatico_id,
    colaborador_id,
    nombres,
    apellidos,
    justificacion,
    anio,
    fecha_inicio,
    fecha_fin,
    destino,
    porcentaje_avance
  `);

  if (colaborador_id) {
    query = query.eq("colaborador_id", colaborador_id);
  }

  const { data, error } = await query;

  if (error) {
    console.error(
      "Error buscando los informes de visita en Supabase:",
      error
    );
    throw new Error("Error fetching travel informs");
  }

  return data ?? [];
};

export const getTravelInformFacility = async (informe_id: string): Promise<TravelInformFacility[]> => {
  const { data, error } = await supabase
    .from("vw_informe_instalacion")
    .select("*")
    .eq("informe_id",informe_id);

  if (error) {
    console.error(
      `Error buscando el informe de visita de Supabase:`,
      error,
    );
    throw new Error("Error fetching travel inform");
  }
  return data;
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

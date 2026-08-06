import type {
  TravelInform,
  TravelInformFacility,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import { supabase } from "@/supabase/client";

export const createNewInform = async (
  payload: Partial<TravelInform>,
): Promise<TravelInform> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informes")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("Error al crear informe", error);
    throw error;
  }

  return data;
};

export const createInformFacility = async (
  payload: Partial<TravelInformFacility>,
): Promise<TravelInformFacility> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informe_instalaciones")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("Error al crear instalación", error);
    throw error;
  }

  return data;
};

export const createInformFacilityReport = async (
  payload: Partial<TravelInformReport>,
): Promise<TravelInformReport> => {

  const cleanPayload = Object.fromEntries(
    Object.entries(payload).filter(([_, value]) => value !== "")
  );

  const { data, error } = await supabase
    .schema("visitas")
    .from("reportes")
    .insert(cleanPayload)
    .select()
    .single();

  if (error) {
    console.error(error);
    throw error;
  }

  return data;
};

export const updateInformFacilityReport = async (
  payload: Partial<TravelInformReport>,
): Promise<TravelInformReport> => {

  const { id, ...rest } = payload;

  const cleanPayload = Object.fromEntries(
    Object.entries(rest).filter(([_, value]) => value !== "")
  );

  const { data, error } = await supabase
    .schema("visitas")
    .from("reportes")
    .update(cleanPayload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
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
    porcentaje_avance,
    es_confirmado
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

export const confirmTravelInform = async (informe_id: string): Promise<TravelInform> => {
  const { data, error } = await supabase
    .schema("visitas")
    .from("informes")
    .update({es_confirmado: true})
    .eq("id",informe_id)
    .select()
    .single();

  if (error) {
    console.error(
      `Error confirmando el informe de visita de Supabase:`,
      error
    );
    throw new Error("Error confirming travel inform");
  }
  return data;
};

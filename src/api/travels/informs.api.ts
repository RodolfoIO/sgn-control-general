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
    Object.entries(payload).filter(([, value]) => value !== "")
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
    Object.entries(rest).filter(([, value]) => value !== "")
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

export const deleteInformFacilityReport = async (id: string): Promise<void> => {
  const { error } = await supabase
    .schema("visitas")
    .from("reportes")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;
};

export const deleteInformFacility = async (id: string): Promise<void> => {
  const { error: reportsError } = await supabase
    .schema("visitas")
    .from("reportes")
    .delete()
    .eq("informe_instalacion_id", id);

  if (reportsError) throw reportsError;

  const { data, error } = await supabase
    .schema("visitas")
    .from("informe_instalaciones")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;

  if (!data || data.length !== 1) {
    throw new Error("No se eliminó la instalación. Verifique los permisos de Supabase.");
  }
};

const travelInformColumns = `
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
  es_confirmado,
  informe_instalacion
`;

export const getTravelInforms = async (
  colaborador_id?: string
): Promise<TravelInform[]> => {
  let query = supabase
  .from("vw_informe_instalacion_reporte")
  .select(travelInformColumns);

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

export const getConfirmedTravelInforms = async (): Promise<TravelInform[]> => {
  const { data, error } = await supabase
    .from("vw_informe_instalacion_reporte")
    .select(travelInformColumns)
    .eq("es_confirmado", true);

  if (error) {
    console.error(
      "Error buscando los informes de visita confirmados en Supabase:",
      error,
    );
    throw new Error("Error fetching confirmed travel informs");
  }

  return data ?? [];
};

export const getTravelInform = async (id: string): Promise<TravelInform | null> => {
  const { data, error } = await supabase
    .from("vw_informe_instalacion_reporte")
    .select(`${travelInformColumns}, informe_instalacion`)
    .eq("id", id)
    .maybeSingle();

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

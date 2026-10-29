import type { Facility } from "@/interfaces/facilities.response";
import { supabase } from "@/supabase/client";

export interface ExternalFacilityName {
  instalacion_id: string;
  nombre_dafa: string;
}

export const fetchFacilities = async (): Promise<Facility[]> => {
    const { data = [], error } = await supabase
      .from('vw_instalaciones_deportivas')
      .select('*')
      .order('nombre_instalacion', { ascending: true })
      .order('region', {ascending: true} );

    if (error) {
      console.error("Error fetching facilities from Supabase:", error);
      throw new Error("Error fetching facilities");
    }

    return data as Facility[];
  };

export const fetchDafaFacilityNames = async (facilityIds: string[]): Promise<ExternalFacilityName[]> => {
  if (!facilityIds.length) return [];
  const { data, error } = await supabase
    .from("vw_instalaciones_dafa_names")
    .select("instalacion_id,nombre_dafa")
    .not("nombre_dafa", "is", null)
    .in("instalacion_id", facilityIds);
  if (error) throw error;
  return (data ?? []).filter((item) => item.instalacion_id && item.nombre_dafa) as ExternalFacilityName[];
};

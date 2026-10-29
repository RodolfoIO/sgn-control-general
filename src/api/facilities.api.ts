import type { Facility } from "@/interfaces/facilities.response";
import { supabase } from "@/supabase/client";

export interface ExternalFacilityName {
  instalacion_id: string;
  nombre_dafa: string;
}

const EXTERNAL_NAME_PAGE_SIZE = 1000;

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

export const fetchDafaFacilityNames = async (): Promise<ExternalFacilityName[]> => {
  const names: ExternalFacilityName[] = [];
  for (let from = 0; ; from += EXTERNAL_NAME_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("vw_instalaciones_dafa_names")
      .select("instalacion_id,nombre_dafa")
      .not("nombre_dafa", "is", null)
      .range(from, from + EXTERNAL_NAME_PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []).filter((item) => item.instalacion_id && item.nombre_dafa) as ExternalFacilityName[];
    names.push(...page);
    if (page.length < EXTERNAL_NAME_PAGE_SIZE) return names;
  }
};

import type { Facility } from "@/interfaces/facilities.response";
import { supabase } from "@/supabase/client";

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
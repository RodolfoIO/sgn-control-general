import type { JobTitle } from "@/interfaces/personal/jobTitle.interface";
import { supabase } from "@/supabase/client";

export const fetchJobTitle = async (): Promise<JobTitle[]> => {
    const { data, error } = await supabase
          .schema("rrhh")
          .from("puestos")
          .select("*")
          .eq("es_activo", true)
          .order("nombre", { ascending: true });

    if (error) {
      console.error("Error fetching job positions from Supabase:", error);
      throw new Error("Error fetching job positions");
    }

    return data as JobTitle[];
  };
import type { JobPosition } from "@/interfaces/jobPosition.interface";
import { supabase } from "@/supabase/client";

export const fetchJobPositions = async (): Promise<JobPosition[]> => {
    const { data, error } = await supabase
          .schema("rrhh")
          .from("puestos")
          .select("*")
          .eq("es_activo", true)
          .order("puesto", { ascending: true });

    if (error) {
      console.error("Error fetching job positions from Supabase:", error);
      throw new Error("Error fetching job positions");
    }

    return data as JobPosition[];
  };
import type { JobPosition } from "@/interfaces/jobPosition";
import { supabase } from "@/supabase/client";

export const fetchJobPosition = async (instalacion: string): Promise<JobPosition[]> => {
    const { data, error } = await supabase
          .from("vw_plazas")
          .select("*")
          .eq("instalacion", instalacion)
          .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching job positions from Supabase:", error);
      throw new Error("Error fetching job positions");
    }

    return data as JobPosition[];
  };
import type { JobPosition } from "@/interfaces/jobPosition";
import type { JobPositionEmployee } from "@/interfaces/jobPositionEmpoyee";
import { supabase } from "@/supabase/client";

export const getJobPosition = async (instalacion: string): Promise<JobPositionEmployee[]> => {

  if (!instalacion) return [];
    const { data, error } = await supabase
          .from("vw_plazas")
          .select("*")
          .eq("instalacion_id", instalacion)
          .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching job positions from Supabase:", error);
      throw new Error("Error fetching job positions");
    }

    return data as JobPositionEmployee[];
  };

  export const createJobPosition = async (positions: Omit<JobPosition, "id">[]): Promise<JobPosition[]> => {
    const { data, error } = await supabase
      .schema("rrhh")
      .from("plazas")
      .insert(positions)
      .select();

    if (error) {
      console.error("Error creating job position in Supabase:", error);
      throw new Error("Error creating job position");
    }

    return data as JobPosition[];
  }
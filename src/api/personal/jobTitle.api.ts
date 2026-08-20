import type {
  JobTitle,
  NewJobTitle,
} from "@/interfaces/personal/jobTitle.interface";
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

export const fetchAllJobTitles = async (): Promise<JobTitle[]> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("puestos")
    .select("*")
    .order("es_activo", { ascending: false })
    .order("nombre", { ascending: true });

  if (error) {
    console.error("Error fetching all job titles from Supabase:", error);
    throw new Error("Error fetching all job titles");
  }

  return data as JobTitle[];
};

export const createJobTitle = async (
  jobTitle: NewJobTitle,
): Promise<JobTitle> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("puestos")
    .insert({
      nombre: jobTitle.nombre.trim(),
      es_administrativo: jobTitle.es_administrativo,
      es_activo: true,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating job title in Supabase:", error);
    throw error;
  }

  return data as JobTitle;
};

export const deactivateJobTitle = async (id: string): Promise<void> => {
  const { error } = await supabase
    .schema("rrhh")
    .from("puestos")
    .update({ es_activo: false })
    .eq("id", id)
    .eq("es_activo", true)
    .select("id")
    .single();

  if (error) {
    console.error("Error deactivating job title in Supabase:", error);
    throw error;
  }
};

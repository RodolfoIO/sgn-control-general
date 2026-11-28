import type {
  JobPosition,
  JobPositionUpdate,
  Renglon,
} from "@/interfaces/personal/jobPosition";
import type {
  ColaboradorPlaza,
  ColaboradorPlazaDetalle,
  PlazaDisponibleFecha,
} from "@/interfaces/personal/jobPositionEmpoyee";
import { supabase } from "@/supabase/client";

export const getJobPosition = async (
  instalacion: string,
): Promise<ColaboradorPlazaDetalle[]> => {
  if (!instalacion) return [];
  const { data, error } = await supabase
    .from("vw_plazas")
    .select("*")
    .eq("instalacion_id", instalacion)
    .eq("es_activo", true)
    .order("nombres", { ascending: true });

  if (error) {
    console.error("Error fetching job positions from Supabase:", error);
    throw new Error("Error fetching job positions");
  }

  return data as ColaboradorPlazaDetalle[];
};

export const getAllJobPositions = async (): Promise<
  ColaboradorPlazaDetalle[]
> => {
  const { data, error } = await supabase
    .from("vw_plazas")
    .select("*")
    .eq("es_activo", true)
    .order("instalacion", { ascending: true })
    .order("puesto", { ascending: true });

  if (error) {
    console.error("Error fetching job position report from Supabase:", error);
    throw new Error("Error fetching job position report");
  }

  return data as ColaboradorPlazaDetalle[];
};

export const getAvailableJobPositions = async (
  instalacion: string,
  fecha: string,
): Promise<PlazaDisponibleFecha[]> => {
  if (!instalacion) return [];

  const { data, error } = await supabase
    .schema("rrhh")
    .rpc("plazas_disponibles_en_fecha", {
      p_instalacion_id: instalacion,
      p_fecha: fecha || null,
    });

  if (error) {
    console.error("Error fetching available job positions:", error);
    throw error;
  }

  return (data ?? []) as PlazaDisponibleFecha[];
};

export const getRenglones = async (): Promise<
  Renglon[]
> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("renglones")
    .select("id, renglon")
    .order("renglon", { ascending: true });

  if (error) {
    console.error("Error fetching renglones from Supabase:", error);
    throw new Error("Error fetching renglones");
  }

  return data as Renglon[];
};

export const createJobPosition = async (
  positions: Omit<JobPosition, "id">[],
): Promise<JobPosition[]> => {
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
};

export const deactivateJobPosition = async (id: string): Promise<void> => {
  const { error } = await supabase
    .schema("rrhh")
    .from("plazas")
    .update({ es_activo: false })
    .eq("id", id)
    .eq("es_activo", true)
    .select("id")
    .single();

  if (error) {
    console.error("Error deactivating job position in Supabase:", error);
    throw new Error("Error deactivating job position");
  }
};

export const updateJobPosition = async (
  id: string,
  updates: JobPositionUpdate,
): Promise<void> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("plazas")
    .update(updates)
    .eq("id", id)
    .eq("es_activo", true)
    .select("id")
    .single();

  if (error || !data) {
    console.error("Error updating job position in Supabase:", error);
    throw new Error("Error updating job position");
  }
};

export const createJobPositionEmployee = async ({
  plaza_id,
  colaborador_id,
  fecha_inicio,
  renglon_id,
}: Omit<ColaboradorPlaza, "id">): Promise<ColaboradorPlaza> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .rpc("asignar_plaza_colaborador", {
      p_colaborador_id: colaborador_id,
      p_plaza_id: plaza_id,
      p_renglon_id: renglon_id,
      p_fecha_inicio: fecha_inicio,
    })
    .single();

  if (error) {
    console.error(
      "Error creating job position with employee in Supabase:",
      error,
    );
    throw new Error("Error creating job position with employee");
  }

  return data as ColaboradorPlaza;
};

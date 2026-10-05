import { supabase } from "@/supabase/client";
import type {
  AdmissionsFacility,
  DailyAdmission,
  DailyAdmissionInput,
} from "@/interfaces/admissions/dailyAdmission.interface";

export const fetchAdmissionsFacilities = async (): Promise<AdmissionsFacility[]> => {
  const { data, error } = await supabase.rpc("control_ingresos_instalaciones_disponibles");
  if (error) throw error;
  return data as AdmissionsFacility[];
};

export const fetchDailyAdmissions = async (
  facilityId: string,
  month: string,
): Promise<DailyAdmission[]> => {
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = `${month}-01`;
  const lastDay = `${month}-${new Date(year, monthNumber, 0).getDate().toString().padStart(2, "0")}`;
  const { data, error } = await supabase
    .schema("ingresos")
    .from("ingresos_diarios")
    .select("*")
    .eq("instalacion_id", facilityId)
    .gte("fecha", firstDay)
    .lte("fecha", lastDay)
    .order("fecha", { ascending: true });

  if (error) throw error;
  const rows = (data ?? []) as DailyAdmission[];
  const userIds = [...new Set(rows.flatMap((row) => [row.registrado_por, row.actualizado_por]))];
  if (userIds.length === 0) return rows;

  const { data: profiles, error: profilesError } = await supabase
    .from("vw_perfil")
    .select("user_id,nombres,apellidos")
    .in("user_id", userIds);
  if (profilesError) throw profilesError;

  const profileNames = new Map(
    (profiles ?? []).map((profile) => [
      profile.user_id,
      [profile.nombres, profile.apellidos].filter(Boolean).join(" ") || "Usuario",
    ]),
  );
  return rows.map((row) => ({
    ...row,
    registrado_nombre: profileNames.get(row.registrado_por) ?? "Usuario",
    actualizado_nombre: profileNames.get(row.actualizado_por) ?? "Usuario",
  }));
};

export const createDailyAdmission = async (input: DailyAdmissionInput) => {
  const { data, error } = await supabase.schema("ingresos").from("ingresos_diarios").insert(input).select().single();
  if (error) throw error;
  return data as DailyAdmission;
};

export const updateDailyAdmission = async (
  id: string,
  input: Pick<DailyAdmissionInput, "hombres" | "mujeres">,
) => {
  const { data, error } = await supabase
    .schema("ingresos")
    .from("ingresos_diarios")
    .update(input)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as DailyAdmission;
};

export const deleteDailyAdmission = async (id: string) => {
  const { error } = await supabase.schema("ingresos").from("ingresos_diarios").delete().eq("id", id);
  if (error) throw error;
};

import { supabase } from "@/supabase/client";
import type {
  AdmissionsFacility,
  DailyAdmission,
  DailyAdmissionInput,
  MonthlyAdmissionRecord,
} from "@/interfaces/admissions/dailyAdmission.interface";

export const fetchAdmissionsFacilities = async (): Promise<AdmissionsFacility[]> => {
  const { data, error } = await supabase.rpc("control_ingresos_instalaciones_disponibles");
  if (error) throw error;
  return data as AdmissionsFacility[];
};

const requireDailyAdmission = (data: unknown): DailyAdmission => {
  const report = Array.isArray(data) ? data[0] : data;
  if (!report || typeof report !== "object") {
    throw new Error("La operación no devolvió un reporte. Verifica tu permiso y el alcance de la instalación.");
  }
  return report as DailyAdmission;
};

export const fetchDailyAdmissions = async (
  facilityId: string,
  month: string,
): Promise<DailyAdmission[]> => {
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = `${month}-01`;
  const lastDay = `${month}-${new Date(year, monthNumber, 0).getDate().toString().padStart(2, "0")}`;
  const { data, error } = await supabase.rpc("control_ingresos_reportes_mes", {
    p_instalacion_id: facilityId,
    p_desde: firstDay,
    p_hasta: lastDay,
  });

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

export const fetchYearlyAdmissionsForFacilities = async (
  facilities: AdmissionsFacility[],
  year: number,
): Promise<MonthlyAdmissionRecord[]> => {
  const firstDay = `${year}-01-01`;
  const lastDay = `${year}-12-31`;
  const reports: MonthlyAdmissionRecord[] = [];

  for (let index = 0; index < facilities.length; index += 8) {
    const batch = facilities.slice(index, index + 8);
    const result = await Promise.all(batch.map(async (facility) => {
      const { data, error } = await supabase.rpc("control_ingresos_reportes_mes", {
        p_instalacion_id: facility.id,
        p_desde: firstDay,
        p_hasta: lastDay,
      });
      if (error) throw error;
      return ((data ?? []) as DailyAdmission[]).map((report) => ({
        ...report,
        nombre_instalacion: facility.nombre_instalacion,
        region: facility.region,
      }));
    }));
    reports.push(...result.flat());
  }

  return reports;
};

export const createDailyAdmission = async (input: DailyAdmissionInput) => {
  const { data, error } = await supabase.rpc("control_ingresos_crear_reporte", {
    p_instalacion_id: input.instalacion_id,
    p_fecha: input.fecha,
    p_hombres: input.hombres,
    p_mujeres: input.mujeres,
  });
  if (error) throw error;
  return requireDailyAdmission(data);
};

export const updateDailyAdmission = async (
  id: string,
  input: Pick<DailyAdmissionInput, "hombres" | "mujeres">,
) => {
  const { data, error } = await supabase.rpc("control_ingresos_actualizar_reporte", {
    p_id: id,
    p_hombres: input.hombres,
    p_mujeres: input.mujeres,
  });
  if (error) throw error;
  return requireDailyAdmission(data);
};

export const deleteDailyAdmission = async (id: string) => {
  const { data, error } = await supabase.rpc("control_ingresos_eliminar_reporte", { p_id: id });
  if (error) throw error;
  if (data !== true) throw new Error("No se pudo eliminar el reporte. Verifica tu permiso y el alcance de la instalación.");
};

import type {
  MaintenanceCatalogResponse,
  MaintenanceEligibleAreaResponse,
  MaintenanceHistoryResponse,
  MaintenanceProgramacionResponse,
  MaintenanceResponsibleResponse,
} from "@/interfaces/functionalMaintenance.response";
import type {
  MaintenanceCatalogs,
  MaintenanceEligibleArea,
  MaintenanceFinalizeInput,
  MaintenanceHistoryEntry,
  MaintenanceProgramacion,
  MaintenanceProgramacionInput,
  MaintenanceReassignInput,
  MaintenanceResponsible,
  MaintenanceWorkInput,
} from "@/interfaces/functionalMaintenance.interface";
import {
  mapMaintenanceCatalogResponse,
  mapMaintenanceEligibleAreaResponse,
  mapMaintenanceHistoryResponse,
  mapMaintenanceProgramacionResponse,
  mapMaintenanceResponsibleResponse,
} from "@/mappers/functionalMaintenance.mapper";
import { supabase } from "@/supabase/client";

const PROGRAMMING_PAGE_SIZE = 1000;

export interface MaintenanceProgrammingQueryFilters {
  instalacionId: string;
  monthStart: string;
  monthEndExclusive: string;
}

export const fetchMaintenanceCatalogs = async (): Promise<MaintenanceCatalogs> => {
  const { data, error } = await supabase.rpc("mantenimiento_catalogos");

  if (error) throw error;
  if (!data || typeof data !== "object") {
    throw new Error("No se pudieron cargar los catálogos de mantenimiento funcional.");
  }

  return mapMaintenanceCatalogResponse(data as MaintenanceCatalogResponse);
};

export const fetchMaintenanceProgramaciones = async ({
  instalacionId,
  monthStart,
  monthEndExclusive,
}: MaintenanceProgrammingQueryFilters): Promise<MaintenanceProgramacion[]> => {
  const rows: MaintenanceProgramacionResponse[] = [];

  for (let from = 0; ; from += PROGRAMMING_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("vw_mantenimiento_programaciones")
      .select("*")
      .eq("instalacion_id", instalacionId)
      .gte("fecha_fin", monthStart)
      .lt("fecha_inicio", monthEndExclusive)
      .order("fecha_inicio", { ascending: true })
      .order("created_at", { ascending: true })
      .range(from, from + PROGRAMMING_PAGE_SIZE - 1);

    if (error) throw error;

    const page = (data ?? []) as MaintenanceProgramacionResponse[];
    rows.push(...page);

    if (page.length < PROGRAMMING_PAGE_SIZE) break;
  }

  return rows.map(mapMaintenanceProgramacionResponse);
};

export const fetchMaintenanceResponsibles = async (
  instalacionId: string,
): Promise<MaintenanceResponsible[]> => {
  const { data, error } = await supabase.rpc("mantenimiento_responsables", {
    p_instalacion_id: instalacionId,
  });

  if (error) throw error;

  return ((data ?? []) as MaintenanceResponsibleResponse[]).map(
    mapMaintenanceResponsibleResponse,
  );
};

export const fetchMaintenanceEligibleAreas = async (
  instalacionId: string,
  trabajoId: string,
  programacionId: string | null,
): Promise<MaintenanceEligibleArea[]> => {
  const { data, error } = await supabase.rpc("mantenimiento_areas_elegibles", {
    p_instalacion_id: instalacionId,
    p_trabajo_id: trabajoId,
    p_programacion_id: programacionId,
  });

  if (error) throw error;

  return ((data ?? []) as MaintenanceEligibleAreaResponse[]).map(
    mapMaintenanceEligibleAreaResponse,
  );
};

export const fetchMaintenanceHistory = async (
  programacionId: string,
): Promise<MaintenanceHistoryEntry[]> => {
  const { data, error } = await supabase.rpc("mantenimiento_programacion_historial", {
    p_id: programacionId,
  });

  if (error) throw error;

  return ((data ?? []) as MaintenanceHistoryResponse[]).map(
    mapMaintenanceHistoryResponse,
  );
};

export const saveMaintenanceWork = async (input: MaintenanceWorkInput): Promise<void> => {
  const { error } = await supabase.rpc("mantenimiento_trabajo_guardar", {
    p_datos: input,
  });
  if (error) throw error;
};

export const changeMaintenanceWorkStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("mantenimiento_trabajo_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

export const saveMaintenanceProgramacion = async (
  input: MaintenanceProgramacionInput,
): Promise<void> => {
  const { error } = await supabase.rpc("mantenimiento_programacion_guardar", {
    p_datos: input,
  });
  if (error) throw error;
};

export const finalizeMaintenanceProgramacion = async (
  input: MaintenanceFinalizeInput,
): Promise<void> => {
  const { error } = await supabase.rpc("mantenimiento_programacion_finalizar", {
    p_id: input.id,
    p_descripcion: input.descripcion,
    p_evidencia_url: input.evidencia_url,
  });
  if (error) throw error;
};

export const changeMaintenanceProgramacionResponsible = async (
  input: MaintenanceReassignInput,
): Promise<void> => {
  const { error } = await supabase.rpc("mantenimiento_programacion_cambiar_responsable", {
    p_id: input.id,
    p_responsable_id: input.responsable_id,
    p_motivo: input.motivo,
  });
  if (error) throw error;
};

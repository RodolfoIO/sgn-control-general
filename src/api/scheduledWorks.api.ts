import { supabase } from "@/supabase/client";
import type {
  ScheduledWork,
  ScheduledWorkFilters,
  ScheduledWorkInput,
  ScheduledWorkOverlaps,
  ScheduledWorkPage,
  ScheduledWorkScheduledDatesInput,
  ScheduledWorkSupervisor,
} from "@/interfaces/scheduledWork.interface";

const PAGE_SIZE = 25;

export const fetchScheduledWorkSupervisors = async (): Promise<ScheduledWorkSupervisor[]> => {
  const { data, error } = await supabase
    .from("trabajos_supervisores")
    .select("id,nombre,es_activo,creado_por,creado_at")
    .eq("es_activo", true)
    .order("nombre", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ScheduledWorkSupervisor[];
};

export const createScheduledWorkSupervisor = async (nombre: string): Promise<ScheduledWorkSupervisor> => {
  const { data, error } = await supabase
    .from("trabajos_supervisores")
    .insert({ nombre: nombre.trim() })
    .select("id,nombre,es_activo,creado_por,creado_at")
    .single();
  if (error) throw error;
  return data as ScheduledWorkSupervisor;
};

export const fetchScheduledWorks = async (filters: ScheduledWorkFilters): Promise<ScheduledWorkPage> => {
  if (filters.facilityIds.length === 0) return { records: [], total: 0 };

  let request = supabase
    .from("trabajos_programados")
    .select("*", { count: "exact" })
    .in("instalacion_id", filters.facilityIds)
    .order("creado_at", { ascending: false })
    .order("id", { ascending: false });

  const term = filters.search.trim().replace(/[(),.\\]/g, "\\$&");
  if (term) request = request.or(`descripcion.ilike.%${term}%,numero_referencia.ilike.%${term}%`);
  if (filters.area) request = request.eq("area_responsable", filters.area);
  switch (filters.status) {
    case "En espera de fecha de inicio":
      request = request.is("fecha_inicio", null).is("fecha_fin", null).is("fecha_real_fin", null);
      break;
    case "A la espera de inicio":
      request = request
        .gte("fecha_inicio", filters.today)
        .is("fecha_real_inicio", null)
        .is("fecha_real_fin", null);
      break;
    case "Fuera de tiempo":
      request = request
        .is("fecha_real_fin", null)
        .or(`and(fecha_real_inicio.is.null,fecha_inicio.lt.${filters.today}),and(fecha_real_inicio.not.is.null,fecha_fin.lt.${filters.today})`);
      break;
    case "En ejecución":
      request = request
        .not("fecha_real_inicio", "is", null)
        .is("fecha_real_fin", null)
        .gte("fecha_fin", filters.today);
      break;
    case "Finalizado":
      request = request.not("fecha_real_fin", "is", null);
      break;
  }
  if (filters.dateFrom || filters.dateTo) {
    request = request
      .not("fecha_inicio", "is", null)
      .lte("fecha_inicio", filters.dateTo || filters.dateFrom)
      .gte("fecha_fin", filters.dateFrom || filters.dateTo);
  }

  const { data, error, count } = await request.range(
    filters.page * PAGE_SIZE,
    (filters.page + 1) * PAGE_SIZE - 1,
  );
  if (error) throw error;
  return { records: (data ?? []) as ScheduledWork[], total: count ?? 0 };
};

export const fetchScheduledWorkOverlaps = async (
  instalacionId: string,
  fechaInicio: string,
  fechaFin: string,
  excludeId?: string,
): Promise<ScheduledWorkOverlaps> => {
  const { data, error } = await supabase.rpc("trabajos_traslapes", {
    p_instalacion_id: instalacionId,
    p_fecha_inicio: fechaInicio,
    p_fecha_fin: fechaFin,
    p_excluir_id: excludeId ?? null,
  });
  if (error) throw error;
  return data as ScheduledWorkOverlaps;
};

export const saveScheduledWork = async (input: ScheduledWorkInput, forceOverlap = false): Promise<ScheduledWork> => {
  const { data, error } = await supabase.rpc("trabajos_guardar", {
    p_id: input.id,
    p_region: input.region,
    p_instalacion_id: input.instalacion_id,
    p_descripcion: input.descripcion,
    p_area_responsable: input.area_responsable,
    p_supervisor_id: input.supervisor_id,
    p_tipo_referencia: input.tipo_referencia,
    p_numero_referencia: input.numero_referencia,
    p_forzar_traslape: forceOverlap,
  });
  if (error) throw error;
  return (data?.[0] ?? data) as ScheduledWork;
};

export const updateScheduledWorkScheduledDates = async (
  input: ScheduledWorkScheduledDatesInput,
  forceOverlap = false,
): Promise<ScheduledWork> => {
  const { data, error } = await supabase.rpc("trabajos_actualizar_fechas_programadas", {
    p_id: input.id,
    p_fecha_inicio: input.fecha_inicio,
    p_fecha_fin: input.fecha_fin,
    p_forzar_traslape: forceOverlap,
  });
  if (error) throw error;
  return (data?.[0] ?? data) as ScheduledWork;
};

export const updateScheduledWorkRealDates = async (
  id: string,
  fechaRealInicio: string | null,
  fechaRealFin: string | null,
): Promise<ScheduledWork> => {
  const { data, error } = await supabase.rpc("trabajos_actualizar_fechas_reales", {
    p_id: id,
    p_fecha_real_inicio: fechaRealInicio,
    p_fecha_real_fin: fechaRealFin,
  });
  if (error) throw error;
  return (data?.[0] ?? data) as ScheduledWork;
};

export const deleteScheduledWork = async (id: string): Promise<void> => {
  const { error } = await supabase.from("trabajos_programados").delete().eq("id", id);
  if (error) throw error;
};

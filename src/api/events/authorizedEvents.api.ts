import { supabase } from "@/supabase/client";
import type {
  AuthorizedEvent,
  AuthorizedEventInput,
  EventEntityType,
  EventType,
  Sport,
} from "@/interfaces/events/authorizedEvent.interface";

export const fetchSports = async (): Promise<Sport[]> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("deportes")
    .select("id,nombre,orden,es_activo")
    .eq("es_activo", true)
    .order("orden", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Sport[];
};

export const fetchEventTypes = async (): Promise<EventType[]> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("tipos_evento")
    .select("id,nombre,es_activo")
    .eq("es_activo", true)
    .order("nombre", { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventType[];
};

export const createEventType = async (nombre: string): Promise<EventType> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("tipos_evento")
    .insert({ nombre: nombre.trim() })
    .select("id,nombre,es_activo")
    .single();
  if (error) throw error;
  return data as EventType;
};

export const fetchEventEntityTypes = async (): Promise<EventEntityType[]> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("tipos_entidad")
    .select("id,nombre,es_activo")
    .eq("es_activo", true)
    .order("nombre", { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventEntityType[];
};

export const createEventEntityType = async (nombre: string): Promise<EventEntityType> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("tipos_entidad")
    .insert({ nombre: nombre.trim() })
    .select("id,nombre,es_activo")
    .single();
  if (error) throw error;
  return data as EventEntityType;
};

export interface AuthorizedEventFilters {
  facilityIds: string[];
  page: number;
  search: string;
  dateFrom: string;
  dateTo: string;
  international: boolean | null;
  eventTypeId: number | null;
}

export interface AuthorizedEventsPage {
  records: AuthorizedEvent[];
  total: number;
}

export const fetchAuthorizedEvents = async ({
  facilityIds,
  page,
  search,
  dateFrom,
  dateTo,
  international,
  eventTypeId,
}: AuthorizedEventFilters): Promise<AuthorizedEventsPage> => {
  if (facilityIds.length === 0) return { records: [], total: 0 };
  let request = supabase
    .schema("eventos")
    .from("registros").select("*", { count: "exact" })
    .in("instalacion_id", facilityIds)
    .order("fecha_inicio", { ascending: true })
    .order("hora_inicio", { ascending: true })
    .order("id", { ascending: false });
  const term = search.trim();
  if (term) request = request.ilike("nombre_evento", `%${term}%`);
  if (international !== null) request = request.eq("es_internacional", international);
  if (eventTypeId !== null) request = request.eq("tipo_evento_id", eventTypeId);
  if (dateFrom || dateTo) {
    request = request
      .lte("fecha_inicio", dateTo || dateFrom)
      .gte("fecha_fin", dateFrom || dateTo);
  }
  const pageSize = 25;
  // Load the prefix needed to paginate correctly after DAFA API rows are merged
  // with Supabase rows in the page.
  const { data, error, count } = await request.range(0, (page + 1) * pageSize - 1);
  if (error) throw error;
  return { records: (data ?? []) as AuthorizedEvent[], total: count ?? 0 };
};

export const fetchEventOverlaps = async (input: AuthorizedEventInput, excludeId?: string): Promise<AuthorizedEvent[]> => {
  let request = supabase
    .schema("eventos")
    .from("registros")
    .select("*")
    .eq("instalacion_id", input.instalacion_id)
    .lte("fecha_inicio", input.fecha_fin)
    .gte("fecha_fin", input.fecha_inicio);
  if (excludeId) request = request.neq("id", excludeId);
  const { data, error } = await request;
  if (error) throw error;
  const start = `${input.fecha_inicio}T${input.hora_inicio.slice(0, 5)}`;
  const end = `${input.fecha_fin}T${input.hora_fin.slice(0, 5)}`;
  return ((data ?? []) as AuthorizedEvent[]).filter((event) => {
    const eventStart = `${event.fecha_inicio}T${event.hora_inicio.slice(0, 5)}`;
    const eventEnd = `${event.fecha_fin}T${event.hora_fin.slice(0, 5)}`;
    return eventStart < end && eventEnd > start;
  });
};

const saveAuthorizedEvent = async (id: string | null, input: AuthorizedEventInput, forceOverlap: boolean) => {
  const { data, error } = await supabase.rpc("eventos_guardar_registro", {
    p_id: id,
    p_instalacion_id: input.instalacion_id,
    p_fecha_inicio: input.fecha_inicio,
    p_fecha_fin: input.fecha_fin,
    p_hora_inicio: input.hora_inicio,
    p_hora_fin: input.hora_fin,
    p_cantidad_personas: input.cantidad_personas,
    p_deporte_id: input.deporte_id,
    p_tipo_evento_id: input.tipo_evento_id,
    p_tipo_entidad_id: input.tipo_entidad_id,
    p_es_internacional: input.es_internacional,
    p_nombre_evento: input.nombre_evento,
    p_medio_solicitud: input.medio_solicitud,
    p_solicitud_dafa_id: input.solicitud_dafa_id,
    p_forzar_traslape: forceOverlap,
  });
  if (error) throw error;
  return (data?.[0] ?? data) as AuthorizedEvent;
};

export const createAuthorizedEvent = (input: AuthorizedEventInput, forceOverlap = false) =>
  saveAuthorizedEvent(null, input, forceOverlap);

export const updateAuthorizedEvent = (id: string, input: AuthorizedEventInput, forceOverlap = false) =>
  saveAuthorizedEvent(id, input, forceOverlap);

export const deleteAuthorizedEvent = async (id: string) => {
  const { error } = await supabase
    .schema("eventos")
    .from("registros")
    .delete()
    .eq("id", id);
  if (error) throw error;
};

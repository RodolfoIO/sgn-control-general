import { supabase } from "@/supabase/client";
import type { DafaRequest, DafaRequestAssignment } from "@/interfaces/events/dafaRequest.interface";
import { ATTENDED_DAFA_STATUSES } from "@/interfaces/events/dafaRequest.interface";

const DAFA_API_URL = import.meta.env.VITE_DAFA_API;

const normalizeRequest = (request: DafaRequest): DafaRequest => ({
  ...request,
  id: Number(request.id),
});

export const fetchDafaRequests = async (dateFrom: string, dateTo: string): Promise<DafaRequest[]> => {
  if (!DAFA_API_URL) throw new Error("No está configurada la variable VITE_DAFA_API.");
  const url = new URL(DAFA_API_URL);
  url.searchParams.set("fecha_inicio", dateFrom);
  url.searchParams.set("fecha_fin", dateTo);

  const response = await fetch(url);
  if (!response.ok) throw new Error(`DAFA respondió con el estado ${response.status}.`);
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error("La respuesta de DAFA no tiene el formato de una lista de solicitudes.");
  return payload.map((item) => normalizeRequest(item as DafaRequest));
};

export const fetchDafaRequestAssignments = async (requestIds: number[]): Promise<DafaRequestAssignment[]> => {
  if (!requestIds.length) return [];
  const { data, error } = await supabase
    .schema("eventos")
    .from("solicitudes_dafa")
    .select("*")
    .in("id", requestIds);
  if (error) throw error;
  return (data ?? []) as DafaRequestAssignment[];
};

export const fetchLinkedDafaRequestIds = async (): Promise<number[]> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("registros")
    .select("solicitud_dafa_id")
    .not("solicitud_dafa_id", "is", null);
  if (error) throw error;
  return (data ?? []).map((event) => Number(event.solicitud_dafa_id));
};

const getGuatemalaToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

export const fetchPendingDafaRequests = async (): Promise<DafaRequestAssignment[]> => {
  const { data, error } = await supabase
    .schema("eventos")
    .from("solicitudes_dafa")
    .select("*")
    .order("fecha_inicio", { ascending: true });
  if (error) throw error;

  const assignments = (data ?? []) as DafaRequestAssignment[];
  if (!assignments.length) return [];

  const requestDates = assignments
    .map((assignment) => assignment["Fecha ingreso UA"]?.slice(0, 10) ?? "")
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  const apiRequests = await fetchDafaRequests(requestDates[0] ?? `${getGuatemalaToday().slice(0, 4)}-01-01`, getGuatemalaToday());
  const apiRequestsById = new Map(apiRequests.map((request) => [request.id, request]));
  const attendedAssignments = assignments.flatMap((assignment) => {
    const latestRequest = apiRequestsById.get(assignment.id);
    if (!latestRequest || !ATTENDED_DAFA_STATUSES.includes(latestRequest.Estado)) return [];
    return [{ ...assignment, ...latestRequest, instalacion_id: assignment.instalacion_id, fecha_inicio: assignment.fecha_inicio, fecha_fin: assignment.fecha_fin }];
  });
  if (!attendedAssignments.length) return [];

  const linkedIds = new Set(await fetchLinkedDafaRequestIds());
  return attendedAssignments.filter((assignment) => !linkedIds.has(assignment.id));
};

export const saveDafaRequestAssignment = async (
  request: DafaRequest,
  instalacionId: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<void> => {
  const { error } = await supabase.schema("eventos").from("solicitudes_dafa").upsert({
    id: request.id,
    solicitud: request.solicitud,
    Servicio: request.Servicio,
    "Unidad Administrativa": request["Unidad Administrativa"],
    FADN: request.FADN,
    Solicitante: request.Solicitante,
    Estado: request.Estado,
    "Motivo NFA": request["Motivo NFA"],
    Observaciones: request.Observaciones,
    "Fecha ingreso UA": request["Fecha ingreso UA"],
    "Fecha proceso": request["Fecha proceso"],
    "Fecha estado actual": request["Fecha estado actual"],
    instalacion_id: instalacionId,
    fecha_inicio: fechaInicio,
    fecha_fin: fechaFin,
  }, { onConflict: "id" });
  if (error) throw error;
};

import { supabase } from "@/supabase/client";
import type { DafaRequest, DafaRequestAssignment } from "@/interfaces/events/dafaRequest.interface";
import { ATTENDED_DAFA_STATUSES } from "@/interfaces/events/dafaRequest.interface";

const DAFA_API_URL = import.meta.env.VITE_DAFA_API;

const normalizeDafaDate = (value: string, field: string): string => {
  const date = value.trim();
  const isoMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const localMatch = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  let year = Number(isoMatch?.[1] ?? localMatch?.[3]);
  const month = Number(isoMatch?.[2] ?? localMatch?.[2]);
  const day = Number(isoMatch?.[3] ?? localMatch?.[1]);
  // DAFA ocasionalmente serializa años de dos dígitos como 0026; interpretarlo como 2026.
  if (year > 0 && year < 100) year += 2000;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (!year || !month || !day || parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(`DAFA entregó una fecha inválida en "${field}": "${value}".`);
  }
  return parsed.toISOString().slice(0, 10);
};

const DAFA_DATE_FIELDS = [
  "Fecha inicio de evento",
  "Fecha finalizacion de evento",
  "Fecha de montaje",
  "Fecha de desmontaje",
  "Fecha de solicitud",
  "Fecha de respuesta",
  "Fecha ingreso UA",
  "Fecha proceso",
  "Fecha estado actual",
] as const;

const describeSupabaseError = (error: unknown): string => {
  if (!error || typeof error !== "object") return String(error || "Error desconocido de Supabase.");
  const details = error as { code?: string; message?: string; details?: string; hint?: string };
  const message = [details.message, details.details, details.hint].filter(Boolean).join(" ");
  if (details.code === "42P10" || message.toLowerCase().includes("no unique or exclusion constraint")) {
    return "Supabase no tiene una clave única para el código solicitud. Aplica la migración 20261023160000_dafa_alphanumeric_request_codes.sql.";
  }
  return [details.code && `[${details.code}]`, message].filter(Boolean).join(" ") || "Error desconocido de Supabase.";
};

const normalizeRequest = (request: DafaRequest): DafaRequest => {
  const solicitud = String(request.solicitud ?? "").trim();
  if (!solicitud) throw new Error("Una solicitud de DAFA no contiene el código alfanumérico de solicitud.");
  const normalized = { ...request, solicitud };
  DAFA_DATE_FIELDS.forEach((field) => {
    const date = normalized[field];
    if (date) normalized[field] = normalizeDafaDate(date, field);
  });
  return normalized;
};

class DafaApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "DafaApiError";
    this.status = status;
  }
}

export const fetchDafaRequests = async (dateFrom: string, dateTo: string): Promise<DafaRequest[]> => {
  if (!DAFA_API_URL) throw new Error("No está configurada la variable VITE_DAFA_API.");
  const services = [3, 4, 89];
  const responses = await Promise.all(services.map(async (idservicio) => {
    const serviceUrl = new URL(DAFA_API_URL);
    serviceUrl.searchParams.set("fecha_inicio", dateFrom);
    serviceUrl.searchParams.set("fecha_fin", dateTo);
    serviceUrl.searchParams.set("idunidad", "3");
    serviceUrl.searchParams.set("idservicio", String(idservicio));
    const result = await fetch(serviceUrl);
    if (!result.ok) {
      const responseDetail = (await result.text()).trim();
      const detail = responseDetail ? `: ${responseDetail.slice(0, 400)}` : ".";
      throw new DafaApiError(result.status, `DAFA rechazó la consulta del servicio ${idservicio} con HTTP ${result.status}${detail}`);
    }
    const data: unknown = await result.json();
    if (!Array.isArray(data)) throw new Error("La respuesta de DAFA no tiene el formato de una lista de solicitudes.");
    return data.map((item) => normalizeRequest(item as DafaRequest));
  }));
  const byRequest = new Map<string, DafaRequest>();
  responses.flat().forEach((item) => byRequest.set(item.solicitud, item));
  return [...byRequest.values()];
};

export const fetchDafaRequestAssignments = async (requestCodes: string[]): Promise<DafaRequestAssignment[]> => {
  if (!requestCodes.length) return [];
  const { data, error } = await supabase
    .schema("eventos")
    .from("solicitudes_dafa")
    .select("*")
    .in("solicitud", requestCodes);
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
    .map((assignment) => assignment.fecha_solicitud?.slice(0, 10) ?? assignment["Fecha ingreso UA"]?.slice(0, 10) ?? "")
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  const apiRequests = await fetchDafaRequests(requestDates[0] ?? `${getGuatemalaToday().slice(0, 4)}-01-01`, getGuatemalaToday());
  const apiRequestsByCode = new Map(apiRequests.map((request) => [request.solicitud, request]));
  const attendedAssignments = assignments.flatMap((assignment) => {
    const latestRequest = apiRequestsByCode.get(assignment.solicitud);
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
): Promise<DafaRequestAssignment> => {
  const normalizedRequest = normalizeRequest(request);
  const { data, error } = await supabase.schema("eventos").from("solicitudes_dafa").upsert({
    solicitud: normalizedRequest.solicitud,
    Servicio: normalizedRequest.Servicio ?? null,
    "Unidad Administrativa": normalizedRequest["Unidad Administrativa"] ?? "Subgerencia de Gestion Nacional",
    FADN: normalizedRequest.FADN,
    Solicitante: normalizedRequest.Solicitante,
    Estado: normalizedRequest.Estado,
    "Motivo NFA": normalizedRequest["Motivo NFA"] ?? null,
    Observaciones: normalizedRequest.Observaciones ?? normalizedRequest["Informacion adicional"],
    "Fecha ingreso UA": normalizedRequest["Fecha ingreso UA"] ?? null,
    "Fecha proceso": normalizedRequest["Fecha proceso"] ?? null,
    "Fecha estado actual": normalizedRequest["Fecha estado actual"] ?? null,
    instalacion_solicitada: normalizedRequest["Instalacion solicitada"],
    area_requerida: normalizedRequest["Area requerida"],
    fecha_solicitud: normalizedRequest["Fecha de solicitud"] ?? normalizedRequest["Fecha ingreso UA"] ?? null,
    fecha_respuesta: normalizedRequest["Fecha de respuesta"] ?? normalizedRequest["Fecha estado actual"] ?? normalizedRequest["Fecha proceso"] ?? null,
    payload: normalizedRequest,
    instalacion_id: instalacionId,
    fecha_inicio: normalizeDafaDate(fechaInicio, "Fecha inicio de evento"),
    fecha_fin: normalizeDafaDate(fechaFin, "Fecha finalizacion de evento"),
  }, { onConflict: "solicitud" }).select("*").single();
  if (error) throw new Error(`Solicitud ${normalizedRequest.solicitud}: ${describeSupabaseError(error)}`);
  return data as DafaRequestAssignment;
};

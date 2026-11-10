import { useEffect, useEffectEvent, useMemo, useState, type FormEvent } from "react";
import { CalendarCheck2, ClipboardCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useSearchParams } from "react-router";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type { AuthorizedEvent, AuthorizedEventInput, EventEntityType, EventFacility, EventType, Sport } from "@/interfaces/events/authorizedEvent.interface";
import { useAuthStore } from "@/store/auth.store";
import {
  useAuthorizedEventsQuery,
  useCreateAuthorizedEventMutation,
  usePendingDafaRequestsQuery,
  useDeleteAuthorizedEventMutation,
  useEventEntityTypesQuery,
  useEventTypesQuery,
  useSportsQuery,
  useCreateEventEntityTypeMutation,
  useCreateEventTypeMutation,
  useUpdateAuthorizedEventMutation,
} from "@/queries/events/useAuthorizedEventsQuery";
import { useActiveFacilitiesQuery, useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { fetchEventOverlaps } from "@/api/events/authorizedEvents.api";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import { getDafaSport, resolveDafaFacility } from "@/features/events/dafaMapping";
import { ATTENDED_DAFA_STATUSES, type DafaRequestAssignment } from "@/interfaces/events/dafaRequest.interface";
import { saveDafaRequestAssignment } from "@/api/events/dafaRequests.api";
import { useDafaFacilityNamesQuery, useDafaRequestAssignmentsQuery, useDafaRequestsQuery, useLinkedDafaRequestIdsQuery } from "@/queries/events/useDafaRequestsQuery";

const ALL_REGIONS = "__todas__";
const NO_REGION = "__sin_region__";
const ALL_SCOPES = "__todos__";
const ALL_EVENT_TYPES = "__todos_los_tipos__";
const EVENTS_PAGE_SIZE = 25;
const getDefaultEventDateRange = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return {
    from: `${year}-${String(month).padStart(2, "0")}-01`,
    to: new Date(Date.UTC(year, month + 2, 0)).toISOString().slice(0, 10),
  };
};

type EventListItem = Omit<AuthorizedEvent, "deporte_id" | "tipo_evento_id" | "tipo_entidad_id"> & {
  deporte_id: number | null;
  tipo_evento_id: number | null;
  tipo_entidad_id: number | null;
  dafaRequest?: DafaRequestAssignment & { facilityAmbiguous?: boolean };
};

const getErrorCode = (error: unknown) =>
  error && typeof error === "object" && "code" in error ? String(error.code) : "";
const asMessage = (error: unknown) => getErrorCode(error) === "PGRST106"
  ? "Supabase no tiene expuesto el esquema requerido en el Data API. Agrega «eventos» e «infraestructura» a los esquemas expuestos del proyecto y vuelve a intentar."
  : error instanceof Error ? error.message : "Ocurrió un error inesperado.";
const formatDate = (value: string | null | undefined) => {
  if (!value || typeof value !== "string") return "Sin fecha";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "Sin fecha";
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
};
const isValidIsoDate = (value: string | null | undefined): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const formatTime = (value: string) => value.slice(0, 5);
const facilityRegion = (facility: EventFacility) => facility.region ?? NO_REGION;
const hasInvalidSpacing = (value: string) => value !== value.trim() || / {2,}/.test(value);
const formatEventName = (value: string) => value
  .toLocaleLowerCase("es-GT")
  .replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (_match, separator: string, letter: string) =>
    `${separator}${letter.toLocaleUpperCase("es-GT")}`);
const formatMonth = (value: string) => {
  const [year, month] = value.split("-").map(Number);
  const monthLabel = new Intl.DateTimeFormat("es-GT", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
  return `${monthLabel.charAt(0).toUpperCase()}${monthLabel.slice(1)} de ${year}`;
};

const AuthorizedEventsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const dafaCompletionId = searchParams.get("completar_dafa_id");
  const user = useAuthStore((state) => state.user);
  const { canEdit, canDelete } = useGetPermissionsByPage(PAGE_PERMISSIONS.authorizedEvents, user);
  const facilitiesQuery = useFacilitiesQuery();
  const activeFacilitiesQuery = useActiveFacilitiesQuery();
  const sportsQuery = useSportsQuery();
  const eventTypesQuery = useEventTypesQuery();
  const entityTypesQuery = useEventEntityTypesQuery();
  const pendingDafaQuery = usePendingDafaRequestsQuery();
  const defaultDateRange = useMemo(() => getDefaultEventDateRange(), []);
  const dafaYear = Number(defaultDateRange.from.slice(0, 4));
  const allFacilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const facilities = useMemo(() => getFacilitiesAvailableToUser(allFacilities, user), [allFacilities, user]);
  const activeFacilities = useMemo(
    () => getFacilitiesAvailableToUser(activeFacilitiesQuery.data ?? [], user),
    [activeFacilitiesQuery.data, user],
  );
  const sports = useMemo(() => sportsQuery.data ?? [], [sportsQuery.data]);
  const eventTypes = useMemo(() => eventTypesQuery.data ?? [], [eventTypesQuery.data]);
  const entityTypes = useMemo(() => entityTypesQuery.data ?? [], [entityTypesQuery.data]);
  const regions = useMemo(() => [...new Set(facilities.map(facilityRegion))]
    .sort((left, right) => left.localeCompare(right, "es")), [facilities]);
  const [selectedRegion, setSelectedRegion] = useState(ALL_REGIONS);
  const [selectedFacility, setSelectedFacility] = useState(ALL_REGIONS);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AuthorizedEvent | null>(null);
  const [page, setPage] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearchText, setDebouncedSearchText] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedScope, setSelectedScope] = useState(ALL_SCOPES);
  const [selectedEventType, setSelectedEventType] = useState(ALL_EVENT_TYPES);
  const hasCustomDateRange = Boolean(dateFrom || dateTo);
  const dafaRequestsQuery = useDafaRequestsQuery(
    dateFrom || (dateTo ? `${dafaYear}-01-01` : defaultDateRange.from),
    dateTo || (dateFrom ? `${dafaYear}-12-31` : defaultDateRange.to),
  );
  const dafaRequests = useMemo(() => dafaRequestsQuery.data ?? [], [dafaRequestsQuery.data]);
  const dafaRequestsMissingDates = useMemo(() => dafaRequests.filter((request) => {
    if (!ATTENDED_DAFA_STATUSES.includes(request.Estado)) return false;
    const start = request["Fecha de montaje"] || request["Fecha inicio de evento"];
    const end = request["Fecha de desmontaje"] || request["Fecha finalizacion de evento"];
    return !isValidIsoDate(start) || !isValidIsoDate(end);
  }).length, [dafaRequests]);
  const dafaAssignmentsQuery = useDafaRequestAssignmentsQuery(dafaRequestsQuery.data);
  const linkedDafaIdsQuery = useLinkedDafaRequestIdsQuery();
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [overlappingEvents, setOverlappingEvents] = useState<AuthorizedEvent[]>([]);
  const [pendingSave, setPendingSave] = useState<{ input: AuthorizedEventInput; eventId: string | null } | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<AuthorizedEvent | null>(null);
  const [completingDafaRequest, setCompletingDafaRequest] = useState<DafaRequestAssignment | null>(null);
  const [savingDafaAssignment, setSavingDafaAssignment] = useState(false);
  const dialogFacilities = useMemo(() => {
    const currentFacility = editing
      ? facilities.find((facility) => facility.id === editing.instalacion_id)
      : undefined;

    if (currentFacility && !activeFacilities.some((facility) => facility.id === currentFacility.id)) {
      return [currentFacility, ...activeFacilities];
    }

    return activeFacilities;
  }, [activeFacilities, editing, facilities]);
  const dialogRegions = useMemo(() => [...new Set(dialogFacilities.map(facilityRegion))]
    .sort((left, right) => left.localeCompare(right, "es")), [dialogFacilities]);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearchText(searchText), 300);
    return () => window.clearTimeout(timeoutId);
  }, [searchText]);
  const openDafaAuthorization = useEffectEvent((request: DafaRequestAssignment | undefined) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("completar_dafa_id");
      return next;
    }, { replace: true });
    if (!request) {
      toast.error("La autorización ya no está pendiente de completar.");
      return;
    }
    setEditing(null);
    setCompletingDafaRequest(request);
    setDialogOpen(true);
  });
  useEffect(() => {
    if (!dafaCompletionId || pendingDafaQuery.isLoading || pendingDafaQuery.isError) return;
    const request = pendingDafaQuery.data?.find((item) => item.solicitud === dafaCompletionId);
    const timeoutId = window.setTimeout(() => openDafaAuthorization(request), 0);
    return () => window.clearTimeout(timeoutId);
  }, [dafaCompletionId, pendingDafaQuery.data, pendingDafaQuery.isError, pendingDafaQuery.isLoading]);
  const eventsFacilities = useMemo(
    () => selectedRegion === ALL_REGIONS
      ? facilities
      : facilities.filter((facility) => facilityRegion(facility) === selectedRegion),
    [facilities, selectedRegion],
  );
  const filteredFacilities = useMemo(
    () => selectedFacility === ALL_REGIONS
      ? eventsFacilities
      : eventsFacilities.filter((facility) => facility.id === selectedFacility),
    [eventsFacilities, selectedFacility],
  );
  const facilityIds = useMemo(() => filteredFacilities.map(({ id }) => id), [filteredFacilities]);
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const eventsQuery = useAuthorizedEventsQuery({
    facilityIds,
    page,
    search: debouncedSearchText,
    dateFrom: dateFrom || (!hasCustomDateRange ? defaultDateRange.from : ""),
    dateTo: dateTo || (!hasCustomDateRange ? defaultDateRange.to : ""),
    international: selectedScope === ALL_SCOPES ? null : selectedScope === "internacional",
    eventTypeId: selectedEventType === ALL_EVENT_TYPES ? null : Number(selectedEventType),
  });
  const dafaFacilityNamesQuery = useDafaFacilityNamesQuery();
  const createMutation = useCreateAuthorizedEventMutation();
  const updateMutation = useUpdateAuthorizedEventMutation();
  const deleteMutation = useDeleteAuthorizedEventMutation();
  const supabaseEvents = useMemo(() => eventsQuery.data?.records ?? [], [eventsQuery.data?.records]);
  const facilityMap = useMemo(() => new Map(facilities.map((facility) => [facility.id, facility])), [facilities]);
  const sportMap = useMemo(() => new Map(sports.map((sport) => [sport.id, sport])), [sports]);
  const eventTypeMap = useMemo(() => new Map(eventTypes.map((type) => [type.id, type])), [eventTypes]);
  const entityTypeMap = useMemo(() => new Map(entityTypes.map((type) => [type.id, type])), [entityTypes]);
  const dafaRequestsToRegister = useMemo(() => {
    const effectiveDateFrom = dateFrom || (!dateFrom && !dateTo ? defaultDateRange.from : "");
    const effectiveDateTo = dateTo || (!dateFrom && !dateTo ? defaultDateRange.to : "");
    const assignmentMap = new Map((dafaAssignmentsQuery.data ?? []).map((assignment) => [assignment.solicitud, assignment]));
    const linkedIds = new Set(linkedDafaIdsQuery.data ?? []);
    const available = dafaRequests
      .filter((request) => ATTENDED_DAFA_STATUSES.includes(request.Estado))
      .filter((request) => {
        const assignment = assignmentMap.get(request.solicitud);
        return !assignment || !linkedIds.has(assignment.id);
      })
      .filter((request) => !debouncedSearchText || `${request.Evento} ${request.solicitud} ${request.Solicitante} ${request.FADN}`.toLocaleLowerCase("es-GT").includes(debouncedSearchText.toLocaleLowerCase("es-GT")))
      .filter((request) => {
        const start = request["Fecha de montaje"] || request["Fecha inicio de evento"];
        const end = request["Fecha de desmontaje"] || request["Fecha finalizacion de evento"];
        if (!isValidIsoDate(start) || !isValidIsoDate(end) || start > end) return false;
        return (!effectiveDateFrom || end >= effectiveDateFrom) && (!effectiveDateTo || start <= effectiveDateTo);
      })
      .map((request) => {
        const assignment = assignmentMap.get(request.solicitud);
        const resolved = resolveDafaFacility(request, facilities, dafaFacilityNamesQuery.data ?? [], assignment?.instalacion_id);
        return {
          ...request,
          id: assignment?.id ?? 0,
          instalacion_id: resolved.facility?.id ?? "",
          fecha_inicio: request["Fecha de montaje"] || request["Fecha inicio de evento"],
          fecha_fin: request["Fecha de desmontaje"] || request["Fecha finalizacion de evento"],
          facilityAmbiguous: resolved.ambiguous,
        } satisfies DafaRequestAssignment & { facilityAmbiguous: boolean };
      })
      .filter((request) => request.instalacion_id ? facilityMap.has(request.instalacion_id) : selectedFacility === ALL_REGIONS && selectedRegion === ALL_REGIONS)
      .filter((request) => selectedFacility === ALL_REGIONS || request.instalacion_id === selectedFacility)
      .filter((request) => selectedRegion === ALL_REGIONS || (request.instalacion_id && facilityMap.has(request.instalacion_id) && facilityRegion(facilityMap.get(request.instalacion_id)!) === selectedRegion));
    return available;
  }, [dafaAssignmentsQuery.data, linkedDafaIdsQuery.data, dafaRequests, facilities, dafaFacilityNamesQuery.data, debouncedSearchText, dateFrom, dateTo, defaultDateRange, selectedFacility, selectedRegion, facilityMap]);
  const dafaEventRows = useMemo<EventListItem[]>(() => dafaRequestsToRegister.map((request) => {
    const assignment = dafaAssignmentsQuery.data?.find((item) => item.solicitud === request.solicitud);
    return {
      id: `dafa:${request.solicitud}`,
      instalacion_id: request.instalacion_id,
      fecha_inicio: request.fecha_inicio,
      fecha_fin: request.fecha_fin,
      hora_inicio: request["Hora inicio de evento"]?.slice(0, 5) || "00:00",
      hora_fin: request["Hora de finalizacion del evento"]?.slice(0, 5) || "23:59",
      cantidad_personas: (Number(request["Cantidad de atletas y personal tecnico"]) || 0) + (Number(request["Aproximado de asistentes"]) || 0),
      deporte_id: getDafaSport(request, sports)?.id ?? null,
      tipo_evento_id: null,
      tipo_entidad_id: null,
      es_internacional: false,
      traslape_forzado: false,
      nombre_evento: request.Evento || `Solicitud ${request.solicitud}`,
      medio_solicitud: "Sistema de la DAFA",
      solicitud_dafa_id: assignment?.id ?? null,
      registrado_por: "",
      actualizado_por: "",
      creado_at: "",
      actualizado_at: "",
      dafaRequest: request,
    };
  }), [dafaRequestsToRegister, dafaAssignmentsQuery.data, sports]);
  const allEventRows = useMemo<EventListItem[]>(() => [...supabaseEvents, ...dafaEventRows]
    .sort((left, right) => String(left.fecha_inicio ?? "").localeCompare(String(right.fecha_inicio ?? ""))
      || String(left.hora_inicio ?? "").localeCompare(String(right.hora_inicio ?? ""))
      || String(left.id ?? "").localeCompare(String(right.id ?? ""))), [supabaseEvents, dafaEventRows]);
  const totalEvents = (eventsQuery.data?.total ?? 0) + dafaEventRows.length;
  const pageCount = Math.max(1, Math.ceil(totalEvents / EVENTS_PAGE_SIZE));
  const events = useMemo(() => allEventRows.slice(page * EVENTS_PAGE_SIZE, (page + 1) * EVENTS_PAGE_SIZE), [allEventRows, page]);
  const eventsByMonth = useMemo(() => events.reduce<Array<{ month: string; events: EventListItem[] }>>((groups, event) => {
    const month = event.fecha_inicio.slice(0, 7);
    const lastGroup = groups.at(-1);
    if (lastGroup?.month === month) lastGroup.events.push(event);
    else groups.push({ month, events: [event] });
    return groups;
  }, []), [events]);

  const openCreate = () => {
    setEditing(null);
    setCompletingDafaRequest(null);
    setDialogOpen(true);
  };

  const openEdit = (event: AuthorizedEvent) => {
    setEditing(event);
    setCompletingDafaRequest(null);
    setDialogOpen(true);
  };

  const handleSave = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    const form = new FormData(formEvent.currentTarget);
    const input: AuthorizedEventInput = {
      instalacion_id: String(form.get("instalacion_id") ?? ""),
      fecha_inicio: String(form.get("fecha_inicio") ?? ""),
      fecha_fin: String(form.get("fecha_fin") ?? ""),
      hora_inicio: String(form.get("hora_inicio") || (completingDafaRequest ? "00:00" : "")),
      hora_fin: String(form.get("hora_fin") || (completingDafaRequest ? "23:59" : "")),
      cantidad_personas: Number(form.get("cantidad_personas")),
      deporte_id: Number(form.get("deporte_id")),
      tipo_evento_id: form.get("tipo_evento_id") ? Number(form.get("tipo_evento_id")) : null,
      tipo_entidad_id: form.get("tipo_entidad_id") ? Number(form.get("tipo_entidad_id")) : null,
      es_internacional: String(form.get("es_internacional")) === "true",
      nombre_evento: String(form.get("nombre_evento") ?? ""),
      medio_solicitud: form.get("medio_solicitud") ? String(form.get("medio_solicitud")) as AuthorizedEventInput["medio_solicitud"] : null,
      solicitud_dafa_id: form.get("solicitud_dafa_id") ? Number(form.get("solicitud_dafa_id")) : null,
    };
    if (hasInvalidSpacing(input.nombre_evento)) {
      toast.error("El nombre del evento no debe tener espacios al inicio, al final ni espacios dobles.");
      return;
    }
    if (!Number.isSafeInteger(input.cantidad_personas) || input.cantidad_personas < 1) {
      toast.error("La cantidad esperada debe ser un entero mayor que cero.");
      return;
    }
    if (input.fecha_fin < input.fecha_inicio ||
      (input.fecha_fin === input.fecha_inicio && input.hora_fin <= input.hora_inicio)) {
      toast.error("La fecha y hora de fin deben ser posteriores al inicio.");
      return;
    }

    const eventId = editing?.id ?? null;
    setPendingSave({ input, eventId });
    try {
      const conflicts = await fetchEventOverlaps(input, eventId ?? undefined);
      if (conflicts.length) {
        setOverlappingEvents(conflicts);
        setOverlapDialogOpen(true);
        return;
      }
      await saveEvent(input, eventId, false);
    } catch (error) {
      if (getErrorCode(error) === "23P01") {
        setOverlappingEvents([]);
        setOverlapDialogOpen(true);
      } else {
        toast.error(asMessage(error));
      }
    }
  };

  const saveEvent = async (input: AuthorizedEventInput, eventId: string | null, forceOverlap: boolean) => {
    try {
      if (completingDafaRequest) {
        setSavingDafaAssignment(true);
        const assignment = await saveDafaRequestAssignment(completingDafaRequest, input.instalacion_id, input.fecha_inicio, input.fecha_fin);
        input.solicitud_dafa_id = assignment.id;
      }
      if (eventId) {
        await updateMutation.mutateAsync({ id: eventId, values: input, forceOverlap });
        toast.success(forceOverlap ? "Evento actualizado con el traslape confirmado." : "Evento actualizado.");
      } else {
        await createMutation.mutateAsync({ values: input, forceOverlap });
        toast.success(forceOverlap ? "Evento registrado con el traslape confirmado." : "Evento registrado.");
      }
      setOverlapDialogOpen(false);
      setPendingSave(null);
      setOverlappingEvents([]);
      setDialogOpen(false);
      void dafaRequestsQuery.refetch();
      void dafaAssignmentsQuery.refetch();
      void linkedDafaIdsQuery.refetch();
      void pendingDafaQuery.refetch();
    } catch (error) {
      if (getErrorCode(error) === "23P01" && !forceOverlap) {
        setOverlappingEvents([]);
        setOverlapDialogOpen(true);
        return;
      }
      toast.error(asMessage(error));
    } finally {
      setSavingDafaAssignment(false);
    }
  };

  const confirmOverlap = () => {
    if (pendingSave) void saveEvent(pendingSave.input, pendingSave.eventId, true);
  };

  const handleDelete = (event: AuthorizedEvent) => setDeletingEvent(event);

  const confirmDelete = async () => {
    if (!deletingEvent) return;
    try {
      await deleteMutation.mutateAsync(deletingEvent.id);
      if (page > 0 && events.length === 1) setPage((currentPage) => Math.max(0, currentPage - 1));
      toast.success("Evento eliminado.");
      setDeletingEvent(null);
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Instalaciones deportivas</p>
          <h1 className="mt-1 text-3xl font-semibold">Eventos autorizados</h1>
          <p className="mt-2 text-muted-foreground">Consulta y administra las reservas de eventos en las instalaciones.</p>
        </div>
        {canEdit && <Button onClick={openCreate}><Plus />Nuevo evento</Button>}
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="events-region">Región</Label>
          <Select value={selectedRegion} onValueChange={(value) => {
            setSelectedRegion(value);
            setSelectedFacility(ALL_REGIONS);
            setPage(0);
          }}>
            <SelectTrigger id="events-region" className="w-full"><SelectValue placeholder="Selecciona una región" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_REGIONS}>Todas las regiones disponibles</SelectItem>
              {regions.map((region) => <SelectItem key={region} value={region}>{region === NO_REGION ? "Sin región" : region}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="events-facility-filter">Instalación deportiva</Label>
          <Select value={selectedFacility} onValueChange={(value) => { setSelectedFacility(value); setPage(0); }}>
            <SelectTrigger id="events-facility-filter" className="w-full"><SelectValue placeholder="Todas las instalaciones" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_REGIONS}>Todas las instalaciones</SelectItem>
              {eventsFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2 lg:col-span-2">
          <Label htmlFor="events-search">Buscar por texto</Label>
          <Input id="events-search" value={searchText} onChange={(change) => { setSearchText(change.target.value); setPage(0); }} placeholder="Nombre del evento" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="events-date-from">Desde fecha</Label>
          <Input id="events-date-from" type="date" value={dateFrom} onChange={(change) => { setDateFrom(change.target.value); setPage(0); }} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="events-date-to">Hasta fecha</Label>
          <Input id="events-date-to" type="date" value={dateTo} onChange={(change) => { setDateTo(change.target.value); setPage(0); }} />
        </div>
        <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">Sin fechas seleccionadas, se muestran eventos del {formatDate(defaultDateRange.from)} al {formatDate(defaultDateRange.to)}.</p>
        <div className="space-y-2">
          <Label htmlFor="events-scope-filter">Alcance del evento</Label>
          <Select value={selectedScope} onValueChange={(value) => { setSelectedScope(value); setPage(0); }}>
            <SelectTrigger id="events-scope-filter" className="w-full"><SelectValue placeholder="Todos los alcances" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SCOPES}>Todos</SelectItem>
              <SelectItem value="nacional">Nacional</SelectItem>
              <SelectItem value="internacional">Internacional</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="events-type-filter">Tipo de evento</Label>
          <Select value={selectedEventType} onValueChange={(value) => { setSelectedEventType(value); setPage(0); }}>
            <SelectTrigger id="events-type-filter" className="w-full"><SelectValue placeholder="Todos los tipos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_EVENT_TYPES}>Todos los tipos</SelectItem>
              {eventTypes.map((type) => <SelectItem key={type.id} value={String(type.id)}>{type.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {invalidDateRange && <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4">La fecha final debe ser igual o posterior a la fecha inicial.</p>}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarCheck2 className="h-5 w-5" />Registro de eventos</h2><Badge variant="outline">{totalEvents} eventos</Badge></div>
        {dafaRequestsQuery.isLoading || dafaAssignmentsQuery.isLoading || linkedDafaIdsQuery.isLoading || dafaFacilityNamesQuery.isLoading ? <p className="py-4 text-center text-sm text-muted-foreground">Consultando autorizaciones DAFA…</p> : dafaRequestsQuery.isError || dafaAssignmentsQuery.isError || linkedDafaIdsQuery.isError || dafaFacilityNamesQuery.isError ? <div className="rounded-md border p-4 text-sm"><p className="text-destructive">No se pudieron consultar las autorizaciones DAFA o sus instalaciones.</p><p className="mt-1 text-muted-foreground">{asMessage(dafaRequestsQuery.error ?? dafaAssignmentsQuery.error ?? linkedDafaIdsQuery.error ?? dafaFacilityNamesQuery.error)}</p><Button className="mt-3" variant="outline" size="sm" onClick={() => { void dafaRequestsQuery.refetch(); void dafaAssignmentsQuery.refetch(); void linkedDafaIdsQuery.refetch(); void dafaFacilityNamesQuery.refetch(); }}>Reintentar</Button></div> : null}
        {dafaRequestsMissingDates > 0 && <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{dafaRequestsMissingDates} solicitud{dafaRequestsMissingDates === 1 ? " atendida de DAFA no se muestra porque no tiene fechas válidas." : "es atendidas de DAFA no se muestran porque no tienen fechas válidas."}</p>}
        {invalidDateRange ? <p className="py-8 text-center text-muted-foreground">Ajusta el rango de fechas para buscar eventos.</p> : eventsQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando eventos…</p> : eventsQuery.isError ? (
            <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar los eventos.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{asMessage(eventsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => void eventsQuery.refetch()}>Reintentar</Button></div>
          ) : facilitiesQuery.isLoading || sportsQuery.isLoading || eventTypesQuery.isLoading || entityTypesQuery.isLoading ? (
            <p className="py-8 text-center text-muted-foreground">Cargando instalaciones y deportes… Ya puedes abrir «Nuevo evento».</p>
          ) : facilitiesQuery.isError || sportsQuery.isError || eventTypesQuery.isError || entityTypesQuery.isError ? (
            <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar las opciones del evento.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{asMessage(facilitiesQuery.error ?? sportsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => {
              void facilitiesQuery.refetch();
              void sportsQuery.refetch();
              void eventTypesQuery.refetch();
              void entityTypesQuery.refetch();
            }}>Reintentar</Button></div>
          ) : facilities.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No hay instalaciones activas disponibles dentro del alcance de tu usuario.</p>
          ) : events.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">No hay eventos para los filtros seleccionados.</p>
          ) : (
            eventsByMonth.map(({ month, events: monthlyEvents }) => (
              <Card key={month}>
                <CardHeader><CardTitle className="text-center text-2xl">{formatMonth(month)}</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1080px] table-fixed text-sm">
                      <colgroup>
                        <col className="w-[16%]" />
                        <col className="w-[15%]" />
                        <col className="w-[10%]" />
                        <col className="w-[13%]" />
                        <col className="w-[13%]" />
                        <col className="w-[15%]" />
                        <col className="w-[10%]" />
                        <col className="w-[8%]" />
                      </colgroup>
                      <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-3 font-medium">Evento</th><th className="px-3 py-3 font-medium">Instalación / región</th><th className="px-3 py-3 font-medium">Deporte</th><th className="px-3 py-3 font-medium">Entidad</th><th className="px-3 py-3 font-medium">Tipo de evento</th><th className="px-3 py-3 font-medium">Fechas y horario</th><th className="px-3 py-3 text-right font-medium">Personas esperadas</th><th className="px-3 py-3 text-right font-medium">Acciones</th></tr></thead>
                      <tbody>
                        {monthlyEvents.map((event) => {
                          const facility = facilityMap.get(event.instalacion_id);
                          return (
                            <tr key={event.id} className={`group border-b last:border-0 ${event.dafaRequest ? "bg-sky-50/80 hover:bg-sky-100/80" : ""}`}>
                              <td className="whitespace-normal break-words px-3 py-3 font-medium" title={event.nombre_evento}><span className="capitalize">{formatEventName(event.nombre_evento)}</span><span className="mt-1 block"><Badge variant={event.solicitud_dafa_id !== null || event.dafaRequest ? "secondary" : "outline"}>{event.solicitud_dafa_id !== null || event.dafaRequest ? "Sistema DAFA" : "SGN Control"}</Badge></span>{event.dafaRequest && <span className="mt-1 block"><Badge variant="outline" className="border-sky-600 text-sky-800">{event.dafaRequest.Estado}</Badge></span>}{event.dafaRequest && <span className="mt-1 block text-xs font-normal text-muted-foreground">Solicitud {event.dafaRequest.solicitud}</span>}{event.medio_solicitud && !event.dafaRequest && <span className="mt-1 block text-xs font-normal text-muted-foreground">Medio: {event.medio_solicitud}</span>}{event.traslape_forzado && <span className="mt-1 block text-xs font-normal text-amber-700">Traslape confirmado</span>}</td>
                              <td className="whitespace-normal break-words px-3 py-3" title={`${facility?.nombre_instalacion ?? event.dafaRequest?.["Instalacion solicitada"] ?? "Instalación"} · ${facility?.region ?? "Sin región"}`}>{facility?.nombre_instalacion ?? (event.dafaRequest ? `${event.dafaRequest["Instalacion solicitada"]}${event.dafaRequest.facilityAmbiguous ? " (coincidencia ambigua)" : " (sin coincidencia)"}` : "Instalación")}<span className="block whitespace-normal break-words text-xs text-muted-foreground">{facility?.region ?? (event.dafaRequest ? "Seleccione instalación al guardar" : "Sin región")}</span></td>
                              <td className="truncate px-3 py-3" title={event.deporte_id ? sportMap.get(event.deporte_id)?.nombre ?? "—" : "—"}>{event.deporte_id ? sportMap.get(event.deporte_id)?.nombre ?? "—" : "—"}</td>
                              <td className="truncate px-3 py-3" title={event.tipo_entidad_id ? entityTypeMap.get(event.tipo_entidad_id)?.nombre ?? "—" : "—"}>{event.tipo_entidad_id ? entityTypeMap.get(event.tipo_entidad_id)?.nombre ?? "—" : "—"}</td>
                              <td className="whitespace-normal break-words px-3 py-3" title={event.tipo_evento_id ? eventTypeMap.get(event.tipo_evento_id)?.nombre ?? "—" : "—"}>{event.tipo_evento_id ? eventTypeMap.get(event.tipo_evento_id)?.nombre ?? "—" : "—"}</td>
                              <td className="truncate px-3 py-3" title={`${formatDate(event.fecha_inicio)} – ${formatDate(event.fecha_fin)} · ${formatTime(event.hora_inicio)} – ${formatTime(event.hora_fin)}`}>{formatDate(event.fecha_inicio)} – {formatDate(event.fecha_fin)}<span className="block truncate text-xs text-muted-foreground">{formatTime(event.hora_inicio)} – {formatTime(event.hora_fin)}</span></td>
                              <td className="px-3 py-3 text-right tabular-nums">{event.cantidad_personas.toLocaleString("es-GT")}</td>
                              <td className="px-1 py-3 text-right"><div className="inline-flex gap-1 opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto">{event.dafaRequest && canEdit && <Button variant="ghost" size="icon-sm" aria-label={`Guardar ${event.nombre_evento} en eventos autorizados`} onClick={() => { setEditing(null); setCompletingDafaRequest(event.dafaRequest ?? null); setDialogOpen(true); }}><ClipboardCheck /></Button>}{!event.dafaRequest && canEdit && <Button variant="ghost" size="icon-sm" aria-label={`Editar ${event.nombre_evento}`} onClick={() => openEdit(event as AuthorizedEvent)}><Pencil /></Button>}{!event.dafaRequest && canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${event.nombre_evento}`} onClick={() => void handleDelete(event as AuthorizedEvent)}><Trash2 className="text-destructive" /></Button>}</div></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
          <div className="flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">{totalEvents === 0 ? "0 eventos" : `Mostrando ${page * EVENTS_PAGE_SIZE + 1}–${page * EVENTS_PAGE_SIZE + events.length} de ${totalEvents} eventos`}</p>
            <div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={() => setPage((currentPage) => Math.max(0, currentPage - 1))} disabled={page === 0 || eventsQuery.isLoading}>Anterior</Button><span className="tabular-nums">Página {Math.min(page + 1, pageCount)} de {pageCount}</span><Button variant="outline" size="sm" onClick={() => setPage((currentPage) => currentPage + 1)} disabled={page + 1 >= pageCount || eventsQuery.isLoading}>Siguiente</Button></div>
          </div>
      </section>

      <EventDialog
        key={`${dialogOpen}-${editing?.id ?? "new"}-${completingDafaRequest?.solicitud ?? ""}-${dialogFacilities.length > 0}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        event={editing}
        dafaRequest={completingDafaRequest}
        facilities={dialogFacilities}
        regions={dialogRegions}
        sports={sports}
        eventTypes={eventTypes}
        entityTypes={entityTypes}
        optionsLoading={facilitiesQuery.isLoading || sportsQuery.isLoading || (!completingDafaRequest && (eventTypesQuery.isLoading || entityTypesQuery.isLoading))}
        optionsError={facilitiesQuery.error ?? sportsQuery.error ?? (!completingDafaRequest ? eventTypesQuery.error ?? entityTypesQuery.error : null)}
        canEdit={canEdit}
        isPending={createMutation.isPending || updateMutation.isPending || savingDafaAssignment}
        onSave={handleSave}
      />

      <Dialog open={overlapDialogOpen} onOpenChange={setOverlapDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Posible traslape de eventos</DialogTitle>
            <DialogDescription>
              Esta instalación ya tiene eventos dentro del horario seleccionado. Revisa los registros antes de confirmar.
            </DialogDescription>
          </DialogHeader>
          {overlappingEvents.length > 0 ? (
            <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">
              {overlappingEvents.map((event) => (
                <li key={event.id} className="border-b pb-2 last:border-0 last:pb-0">
                  <span className="font-medium">{event.nombre_evento}</span>
                  <span className="block text-muted-foreground">{formatDate(event.fecha_inicio)} {formatTime(event.hora_inicio)} – {formatDate(event.fecha_fin)} {formatTime(event.hora_fin)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md border p-3 text-sm text-muted-foreground">Se detectó un traslape mientras se guardaba el evento. Confirma si deseas continuar.</p>
          )}
          <DialogFooter className="flex-col-reverse sm:flex-row">
            <Button type="button" variant="outline" onClick={() => setOverlapDialogOpen(false)}>Volver al evento</Button>
            <Button type="button" onClick={confirmOverlap} disabled={!pendingSave || createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending) ? "Registrando…" : "Registrar de todos modos"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingEvent)} onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeletingEvent(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar evento autorizado</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar «{deletingEvent?.nombre_evento}»? Se guardará una copia en el registro de auditoría.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeletingEvent(null)} disabled={deleteMutation.isPending}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Eliminando…" : "Sí, eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const EventDialog = ({
  open,
  onOpenChange,
  event,
  dafaRequest,
  facilities,
  regions,
  sports,
  eventTypes,
  entityTypes,
  optionsLoading,
  optionsError,
  canEdit,
  isPending,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: AuthorizedEvent | null;
  dafaRequest: DafaRequestAssignment | null;
  facilities: EventFacility[];
  regions: string[];
  sports: Sport[];
  eventTypes: EventType[];
  entityTypes: EventEntityType[];
  optionsLoading: boolean;
  optionsError: unknown;
  canEdit: boolean;
  isPending: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) => {
  const firstFacility = facilities.find((facility) => facility.id === (dafaRequest?.instalacion_id ?? event?.instalacion_id)) ?? facilities[0];
  const [selectedRegion, setSelectedRegion] = useState(dafaRequest && !dafaRequest.instalacion_id ? ALL_REGIONS : facilityRegion(firstFacility ?? { id: "", nombre_instalacion: "", region: null }));
  const [selectedFacility, setSelectedFacility] = useState(firstFacility?.id ?? "");
  const [selectedEventType, setSelectedEventType] = useState(event?.tipo_evento_id ? String(event.tipo_evento_id) : "");
  const dafaSport = dafaRequest ? getDafaSport(dafaRequest, sports) : null;
  const dafaId = dafaRequest && dafaRequest.id > 0 ? dafaRequest.id : event?.solicitud_dafa_id ?? null;
  const [selectedEntityType, setSelectedEntityType] = useState(event?.tipo_entidad_id ? String(event.tipo_entidad_id) : "");
  const [selectedSport, setSelectedSport] = useState(event?.deporte_id ? String(event.deporte_id) : dafaSport ? String(dafaSport.id) : "");
  const [selectedMedium, setSelectedMedium] = useState(event?.medio_solicitud ?? (dafaRequest ? "Sistema de la DAFA" : ""));
  const [isInternational, setIsInternational] = useState(event?.es_internacional ?? false);
  const [showAddType, setShowAddType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [showAddEntityType, setShowAddEntityType] = useState(false);
  const [newEntityTypeName, setNewEntityTypeName] = useState("");
  const createTypeMutation = useCreateEventTypeMutation();
  const createEntityTypeMutation = useCreateEventEntityTypeMutation();
  const regionFacilities = useMemo(
    () => selectedRegion === ALL_REGIONS ? facilities : facilities.filter((facility) => facilityRegion(facility) === selectedRegion),
    [facilities, selectedRegion],
  );
  const activeEntityType = selectedEntityType || (entityTypes[0] ? String(entityTypes[0].id) : "");
  const activeSport = selectedSport || (dafaSport ? String(dafaSport.id) : "");
  const defaultDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());

  const addEventType = async () => {
    const name = newTypeName.trim();
    if (!name) return;
    if (hasInvalidSpacing(newTypeName)) {
      toast.error("El tipo de evento no debe tener espacios al inicio, al final ni espacios dobles.");
      return;
    }
    try {
      const created = await createTypeMutation.mutateAsync(name);
      setSelectedEventType(String(created.id));
      setNewTypeName("");
      setShowAddType(false);
      toast.success("Tipo de evento añadido.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const addEntityType = async () => {
    const name = newEntityTypeName.trim();
    if (!name) return;
    if (hasInvalidSpacing(newEntityTypeName)) {
      toast.error("El tipo de entidad no debe tener espacios al inicio, al final ni espacios dobles.");
      return;
    }
    try {
      const created = await createEntityTypeMutation.mutateAsync(name);
      setSelectedEntityType(String(created.id));
      setNewEntityTypeName("");
      setShowAddEntityType(false);
      toast.success("Tipo de entidad añadido.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{event ? "Editar evento autorizado" : dafaRequest ? "Completar evento DAFA" : "Registrar evento autorizado"}</DialogTitle>
          <DialogDescription>{dafaRequest ? `Solicitud DAFA ${dafaRequest.solicitud} · ${dafaRequest.Solicitante} · ${dafaRequest.Servicio ?? "Servicio DAFA"}. Confirma instalación, deporte y alcance; los datos disponibles se precargan desde la API.` : "El horario se interpreta como un intervalo continuo entre fecha y hora de inicio y fecha y hora de fin."}</DialogDescription>
        </DialogHeader>
        <form key={`${event?.id ?? dafaRequest?.id ?? "new-event"}-${firstFacility?.id ?? "loading"}-${sports.length}`} onSubmit={onSave} className="space-y-4">
          {optionsLoading && <p className="text-sm text-muted-foreground">Cargando instalaciones y deportes…</p>}
          {Boolean(optionsError) && <p className="text-sm text-destructive">No se pudieron cargar las opciones. Reintenta desde la página antes de guardar.</p>}
          {!optionsLoading && !optionsError && (!facilities.length || !sports.length || !eventTypes.length || !entityTypes.length) && <p className="text-sm text-destructive">Se necesita al menos una instalación, un deporte, un tipo de evento y una entidad solicitante para guardar el evento.</p>}
          <div className="space-y-2"><Label htmlFor="event-name">Nombre del evento</Label><Input id="event-name" name="nombre_evento" className="capitalize" maxLength={180} defaultValue={dafaRequest?.Evento ?? event?.nombre_evento ?? ""} placeholder={dafaRequest ? `Nombre del evento de la solicitud ${dafaRequest.solicitud}` : undefined} required /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="event-region">Región</Label><Select value={selectedRegion} onValueChange={(region) => { setSelectedRegion(region); setSelectedFacility(region === ALL_REGIONS ? "" : facilities.find((facility) => facilityRegion(facility) === region)?.id ?? ""); }} disabled={Boolean(dafaId)} required><SelectTrigger id="event-region" className="w-full"><SelectValue placeholder="Selecciona región" /></SelectTrigger><SelectContent>{dafaRequest && <SelectItem value={ALL_REGIONS}>Todas las regiones</SelectItem>}{regions.map((region) => <SelectItem key={region} value={region}>{region === NO_REGION ? "Sin región" : region}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="event-facility">Instalación deportiva</Label><Select value={selectedFacility} onValueChange={setSelectedFacility} disabled={Boolean(dafaId)} required><SelectTrigger id="event-facility" className="w-full"><SelectValue placeholder="Selecciona instalación" /></SelectTrigger><SelectContent>{regionFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent></Select><input type="hidden" name="instalacion_id" value={selectedFacility} /></div>
            <div className="space-y-2"><Label htmlFor="event-sport">Deporte</Label><Select value={activeSport} onValueChange={setSelectedSport} required><SelectTrigger id="event-sport" className="w-full"><SelectValue placeholder="Selecciona deporte" /></SelectTrigger><SelectContent>{sports.map((sport) => <SelectItem key={sport.id} value={String(sport.id)}>{sport.nombre}</SelectItem>)}</SelectContent></Select><input type="hidden" name="deporte_id" value={activeSport} />{dafaSport && <p className="text-xs text-muted-foreground">Propuesto según FADN; puedes cambiarlo antes de guardar.</p>}</div>
          </div>
          <>
            <div className="space-y-2"><Label htmlFor="event-type">Tipo de evento</Label><Select value={selectedEventType} onValueChange={setSelectedEventType} required><SelectTrigger id="event-type" className="w-full"><SelectValue placeholder="Selecciona tipo de evento" /></SelectTrigger><SelectContent>{eventTypes.map((type) => <SelectItem key={type.id} value={String(type.id)}>{type.nombre}</SelectItem>)}</SelectContent></Select><input type="hidden" name="tipo_evento_id" value={selectedEventType} />{canEdit && <Button type="button" variant="link" className="h-auto px-0" onClick={() => setShowAddType((visible) => !visible)}><Plus className="mr-1 h-4 w-4" />Añadir tipo de evento</Button>}{showAddType && <div className="flex gap-2"><Input aria-label="Nombre del nuevo tipo de evento" value={newTypeName} onChange={(change) => setNewTypeName(change.target.value)} maxLength={100} placeholder="Ej. Campeonato nacional" /><Button type="button" variant="outline" onClick={() => void addEventType()} disabled={createTypeMutation.isPending || !newTypeName.trim()}>{createTypeMutation.isPending ? "Añadiendo…" : "Añadir"}</Button></div>}</div>
            <div className="space-y-2"><Label htmlFor="event-organization">Entidad solicitante</Label><Select value={activeEntityType} onValueChange={setSelectedEntityType} required><SelectTrigger id="event-organization" className="w-full"><SelectValue placeholder="Selecciona entidad solicitante" /></SelectTrigger><SelectContent>{entityTypes.map((type) => <SelectItem key={type.id} value={String(type.id)}>{type.nombre}</SelectItem>)}</SelectContent></Select><input type="hidden" name="tipo_entidad_id" value={activeEntityType} />{canEdit && <Button type="button" variant="link" className="h-auto px-0" onClick={() => setShowAddEntityType((visible) => !visible)}><Plus className="mr-1 h-4 w-4" />Añadir entidad</Button>}{showAddEntityType && <div className="flex gap-2"><Input aria-label="Nombre de la entidad solicitante" value={newEntityTypeName} onChange={(change) => setNewEntityTypeName(change.target.value)} maxLength={100} placeholder="Ej. Comité organizador" /><Button type="button" variant="outline" onClick={() => void addEntityType()} disabled={createEntityTypeMutation.isPending || !newEntityTypeName.trim()}>{createEntityTypeMutation.isPending ? "Añadiendo…" : "Añadir"}</Button></div>}</div>
          </>
          {dafaRequest && <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">Solicitud DAFA {dafaRequest.solicitud}{dafaId !== null && <input type="hidden" name="solicitud_dafa_id" value={dafaId} />}</div>}
          <div className="space-y-2"><Label htmlFor="event-medium">Medio de recepción</Label><Select name="medio_solicitud" value={selectedMedium} onValueChange={setSelectedMedium} required><SelectTrigger id="event-medium" className="w-full"><SelectValue placeholder="Selecciona el medio de recepción" /></SelectTrigger><SelectContent><SelectItem value="Gerencia">Gerencia</SelectItem><SelectItem value="Localmente">Localmente</SelectItem><SelectItem value="Solicitud por escrito">Solicitud por escrito</SelectItem><SelectItem value="Sistema de la DAFA">Sistema de la DAFA</SelectItem></SelectContent></Select></div>
          <div className="flex items-center justify-between rounded-md border p-3"><div><Label htmlFor="event-international">Alcance del evento</Label><p className="text-sm text-muted-foreground">{isInternational ? "Internacional" : "Nacional"}</p></div><Switch id="event-international" checked={isInternational} onCheckedChange={setIsInternational} aria-label="Evento internacional" /><input type="hidden" name="es_internacional" value={String(isInternational)} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="event-start-date">Fecha de inicio (montaje)</Label><Input id="event-start-date" name="fecha_inicio" type="date" defaultValue={dafaRequest?.fecha_inicio || event?.fecha_inicio || defaultDate} readOnly={Boolean(dafaRequest?.["Fecha de montaje"])} required /></div>
            <div className="space-y-2"><Label htmlFor="event-end-date">Fecha de fin (desmontaje)</Label><Input id="event-end-date" name="fecha_fin" type="date" defaultValue={dafaRequest?.fecha_fin || event?.fecha_fin || defaultDate} readOnly={Boolean(dafaRequest?.["Fecha de desmontaje"])} required /></div>
            <div className="space-y-2"><Label htmlFor="event-start-time">Hora de inicio (opcional)</Label><Input id="event-start-time" name="hora_inicio" type="time" defaultValue={event ? formatTime(event.hora_inicio) : dafaRequest ? formatTime(dafaRequest["Hora inicio de evento"] ?? "") : "08:00"} /></div>
            <div className="space-y-2"><Label htmlFor="event-end-time">Hora de fin (opcional)</Label><Input id="event-end-time" name="hora_fin" type="time" defaultValue={event ? formatTime(event.hora_fin) : dafaRequest ? formatTime(dafaRequest["Hora de finalizacion del evento"] ?? "") : "17:00"} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="event-people">Cantidad de personas esperadas</Label><Input id="event-people" name="cantidad_personas" type="number" min="1" max="2147483647" step="1" defaultValue={event?.cantidad_personas ?? (dafaRequest ? (Number(dafaRequest["Cantidad de atletas y personal tecnico"]) || 0) + (Number(dafaRequest["Aproximado de asistentes"]) || 0) : 1)} required /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit" disabled={isPending || optionsLoading || Boolean(optionsError) || !facilities.length || !sports.length || !eventTypes.length || !entityTypes.length || !selectedFacility || !activeSport || !selectedEventType || !activeEntityType || !selectedMedium}>{isPending ? "Guardando…" : event ? "Guardar cambios" : dafaRequest ? "Guardar en eventos autorizados" : "Registrar evento"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AuthorizedEventsPage;

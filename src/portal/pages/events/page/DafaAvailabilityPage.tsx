import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { AlertTriangle, CalendarCheck2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchScheduledWorkOverlaps } from "@/api/scheduledWorks.api";
import { saveDafaRequestAssignment } from "@/api/events/dafaRequests.api";
import { ATTENDED_DAFA_STATUSES } from "@/interfaces/events/dafaRequest.interface";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useDafaFacilityNamesQuery, useDafaRequestAssignmentsQuery, useDafaRequestsQuery } from "@/queries/events/useDafaRequestsQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import type { DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import type { ScheduledWorkOverlaps } from "@/interfaces/scheduledWork.interface";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import { resolveDafaFacility } from "@/features/events/dafaMapping";

const getGuatemalaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const getRange = () => {
  const to = getGuatemalaToday();
  const from = new Date(`${to}T12:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 29);
  return { from: from.toISOString().slice(0, 10), to };
};
const formatDate = (value?: string) => {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
};

const DafaAvailabilityPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(PAGE_PERMISSIONS.availabilityVerification, user);
  const initialRange = useMemo(() => getRange(), []);
  const [dateFrom, setDateFrom] = useState(initialRange.from);
  const [dateTo, setDateTo] = useState(initialRange.to);
  const [selected, setSelected] = useState<DafaRequest | null>(null);
  const syncedKeys = useRef(new Set<string>());
  const [syncError, setSyncError] = useState<string | null>(null);
  const requestsQuery = useDafaRequestsQuery(dateFrom, dateTo);
  const assignmentsQuery = useDafaRequestAssignmentsQuery(requestsQuery.data);
  const facilitiesQuery = useFacilitiesQuery();
  const facilities = useMemo(() => getFacilitiesAvailableToUser(facilitiesQuery.data ?? [], user), [facilitiesQuery.data, user]);
  const facilityIds = useMemo(() => facilities.map((facility) => facility.id), [facilities]);
  const facilityNamesQuery = useDafaFacilityNamesQuery(facilityIds);
  const allRequests = useMemo(() => requestsQuery.data ?? [], [requestsQuery.data]);
  const requests = useMemo(() => allRequests.filter((request) => request.Estado === "EN PROCESO"), [allRequests]);
  const assignmentById = useMemo(() => new Map((assignmentsQuery.data ?? []).map((assignment) => [assignment.solicitud, assignment])), [assignmentsQuery.data]);
  const allResolved = useMemo(() => allRequests.map((request) => ({
    request,
    facility: resolveDafaFacility(request, facilities, facilityNamesQuery.data ?? []).facility,
  })), [allRequests, facilities, facilityNamesQuery.data]);
  const resolved = useMemo(() => allResolved.filter(({ request }) => request.Estado === "EN PROCESO"), [allResolved]);
  const conflicts = useQueries({ queries: resolved.map(({ request, facility }) => {
    const start = request["Fecha inicio de evento"];
    const end = request["Fecha finalizacion de evento"];
    return {
      queryKey: ["dafa-availability-conflicts", request.solicitud, facility?.id, start, end],
      queryFn: () => fetchScheduledWorkOverlaps(facility!.id, start, end),
      enabled: Boolean(facility && start && end && start <= end),
      retry: false,
      staleTime: 60_000,
    };
  }) });
  const conflictById = new Map(requests.map((request, index) => [request.solicitud, conflicts[index]]));
  useEffect(() => {
    if (!canEdit || !allRequests.length || !facilities.length) return;
    const eligible = allResolved.filter(({ request, facility }) => facility
      && ATTENDED_DAFA_STATUSES.includes(request.Estado)
      && request["Fecha inicio de evento"] && request["Fecha finalizacion de evento"]);
    const key = `${dateFrom}:${dateTo}:${eligible.map(({ request, facility }) => `${request.solicitud}-${facility?.id}`).join(",")}`;
    if (syncedKeys.current.has(key)) return;
    syncedKeys.current.add(key);
    void Promise.all(eligible.map(({ request, facility }) => saveDafaRequestAssignment(
      request,
      facility!.id,
      request["Fecha inicio de evento"],
      request["Fecha finalizacion de evento"],
    ))).then(() => setSyncError(null)).catch((error: unknown) => {
      setSyncError(error instanceof Error ? error.message : "No se pudieron registrar las solicitudes DAFA en Supabase.");
    });
  }, [canEdit, allRequests, facilities, allResolved, dateFrom, dateTo]);
  const invalidRange = dateFrom > dateTo;
  return <div className="space-y-6">
    <header><p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Calendario de eventos</p><h1 className="mt-1 text-3xl font-semibold">Verificación de disponibilidades</h1><p className="mt-2 max-w-3xl text-muted-foreground">Las solicitudes DAFA se consultan automáticamente y se cotejan con eventos autorizados e intervenciones de infraestructura.</p></header>
    <Card><CardHeader><CardTitle>Período de solicitudes DAFA</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="space-y-2"><Label htmlFor="dafa-from">Desde</Label><Input id="dafa-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="dafa-to">Hasta</Label><Input id="dafa-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
      <Button variant="outline" onClick={() => void requestsQuery.refetch()} disabled={requestsQuery.isFetching || invalidRange}><RefreshCw className={requestsQuery.isFetching ? "animate-spin" : ""} />Actualizar</Button>
      {invalidRange && <p className="text-sm text-destructive sm:col-span-2">La fecha final debe ser igual o posterior a la inicial.</p>}
    </CardContent></Card>
    {requestsQuery.isLoading || facilitiesQuery.isLoading || facilityNamesQuery.isLoading ? <p className="py-10 text-center text-muted-foreground">Cargando solicitudes y disponibilidad…</p>
      : requestsQuery.isError ? <p className="py-8 text-center text-destructive">No se pudieron cargar las solicitudes DAFA: {requestsQuery.error.message}</p>
      : facilitiesQuery.isError ? <p className="py-8 text-center text-destructive">No se pudieron cargar las instalaciones.</p>
      : facilityNamesQuery.isError ? <p className="py-8 text-center text-destructive">No se pudieron cargar los nombres de instalación de DAFA.</p>
      : !resolved.length ? <p className="py-10 text-center text-muted-foreground">No hay solicitudes DAFA en estado EN PROCESO en el período seleccionado.</p>
      : <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Solicitudes DAFA</h2><Badge variant="outline">{resolved.length} solicitudes</Badge></div>
        {syncError && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">No se pudieron sincronizar los eventos atendidos en Supabase: {syncError}</p>}
        <div className="space-y-4">{resolved.map(({ request, facility }, index) => {
          const query = conflicts[index];
          const details = query.data as ScheduledWorkOverlaps | undefined;
          const hasConflict = Boolean(details && (details.eventos.length || details.trabajos.length));
          const failed = query.isError;
          return <Card key={request.solicitud}><CardHeader className="gap-2 border-b sm:flex-row sm:items-start sm:justify-between"><div><CardTitle className="text-lg">{request.Evento || `Solicitud ${request.solicitud}`}</CardTitle><p className="text-sm text-muted-foreground">Solicitud DAFA {request.solicitud} · {request.Solicitante}</p></div><Badge variant={hasConflict || failed || !facility ? "destructive" : "default"}>{query.isFetching ? "Verificando fechas…" : !facility ? "Instalación sin coincidencia" : failed ? "No se pudo verificar" : hasConflict ? "Conflicto de fechas" : "Sin conflictos"}</Badge></CardHeader>
            <CardContent className="space-y-5 pt-5">{failed && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">No se pudo consultar el detalle de disponibilidad: {query.error instanceof Error ? query.error.message : "Error desconocido de Supabase."}</p>}<dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div><dt className="text-muted-foreground">Estado</dt><dd className="font-medium">{request.Estado}</dd></div><div><dt className="text-muted-foreground">FADN</dt><dd>{request.FADN}</dd></div><div><dt className="text-muted-foreground">Instalación solicitada</dt><dd>{request["Instalacion solicitada"]}</dd></div><div><dt className="text-muted-foreground">Instalación vinculada</dt><dd>{facility?.nombre_instalacion ?? "No identificada en el catálogo"}</dd></div><div><dt className="text-muted-foreground">Área requerida</dt><dd>{request["Area requerida"]}</dd></div><div><dt className="text-muted-foreground">Fechas del evento</dt><dd>{formatDate(request["Fecha inicio de evento"])} – {formatDate(request["Fecha finalizacion de evento"])}</dd></div><div><dt className="text-muted-foreground">Horario del evento</dt><dd>{request["Hora inicio de evento"]} – {request["Hora de finalizacion del evento"]}</dd></div><div><dt className="text-muted-foreground">Montaje</dt><dd>{formatDate(request["Fecha de montaje"])} · {request["Horario de montaje"]}</dd></div><div><dt className="text-muted-foreground">Desmontaje</dt><dd>{formatDate(request["Fecha de desmontaje"])} · {request["Horario de desmontaje"]}</dd></div><div><dt className="text-muted-foreground">Solicitud recibida</dt><dd>{formatDate(request["Fecha de solicitud"] ?? request["Fecha ingreso UA"] ?? assignmentById.get(request.solicitud)?.fecha_solicitud ?? undefined)}</dd></div><div><dt className="text-muted-foreground">Respuesta DAFA</dt><dd>{formatDate(request["Fecha de respuesta"] ?? request["Fecha estado actual"] ?? request["Fecha proceso"] ?? assignmentById.get(request.solicitud)?.fecha_respuesta ?? undefined)}</dd></div><div><dt className="text-muted-foreground">Atletas y personal técnico</dt><dd>{request["Cantidad de atletas y personal tecnico"]}</dd></div><div><dt className="text-muted-foreground">Asistentes aproximados</dt><dd>{request["Aproximado de asistentes"]}</dd></div><div><dt className="text-muted-foreground">Abierto al público</dt><dd>{request["Abierto al publico"]}</dd></div><div><dt className="text-muted-foreground">Contacto encargado</dt><dd>{request["Encargado evento"]} · {request["Telefono encargado"]} · {request["Correo encargado"]}</dd></div>
              {request["Informacion adicional"] && <div className="sm:col-span-2 lg:col-span-3"><dt className="text-muted-foreground">Información adicional</dt><dd className="whitespace-pre-wrap">{request["Informacion adicional"]}</dd></div>}
            </dl><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="text-sm text-muted-foreground">{details ? `${details.eventos.length} evento(s), ${details.trabajos.length} intervención(es) coincidentes` : "La verificación se ejecuta automáticamente."}</p><Button variant={hasConflict ? "destructive" : "outline"} onClick={() => setSelected(request)} disabled={!details}><AlertTriangle />Ver detalle de conflictos</Button></div></CardContent></Card>;
        })}</div></section>}
    <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle className="flex items-center gap-2"><CalendarCheck2 className="h-5 w-5" />Conflictos de disponibilidad</DialogTitle><DialogDescription>{selected?.Evento} · {selected?.["Instalacion solicitada"]}</DialogDescription></DialogHeader>{selected && (() => { const detail = conflictById.get(selected.solicitud)?.data as ScheduledWorkOverlaps | undefined; return <div className="max-h-[60vh] space-y-4 overflow-y-auto">{detail && !detail.eventos.length && !detail.trabajos.length && <p className="text-sm text-muted-foreground">No se encontraron conflictos en las fechas solicitadas.</p>}{detail?.eventos.map((event) => <div key={event.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Evento autorizado: {event.nombre_evento}</p><p className="text-muted-foreground">{formatDate(event.fecha_inicio)} – {formatDate(event.fecha_fin)}</p></div>)}{detail?.trabajos.map((work) => <div key={work.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Intervención: {work.descripcion}</p><p className="text-muted-foreground">{formatDate(work.fecha_inicio ?? "")} – {formatDate(work.fecha_fin ?? "")} · {work.area_responsable}</p></div>)}</div>; })()}</DialogContent></Dialog>
  </div>;
};
export default DafaAvailabilityPage;

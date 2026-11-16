import { useMemo, useState } from "react";
import { AlertTriangle, CalendarCheck2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchScheduledWorkOverlaps } from "@/api/scheduledWorks.api";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type { DafaEstado, DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import type { ScheduledWorkOverlaps } from "@/interfaces/scheduledWork.interface";
import { useDafaRequestAssignmentsQuery, useDafaRequestsQuery, useSaveDafaRequestAssignmentMutation } from "@/queries/events/useDafaRequestsQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

const ALL = "__todas__";
const ALL_STATUSES = "__todos_los_estados__";
const NO_REGION = "__sin_region__";
const DAFA_STATUSES: DafaEstado[] = [
  "EN PROCESO",
  "ATENDIDA TOTALMENTE",
  "ATENDIDA PARCIALMENTE",
  "NO FACTIBLE DE ATENDER",
];

const getGuatemalaToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const getInitialDateRange = () => {
  const today = getGuatemalaToday();
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to: today };
};

const formatDate = (value: string) => {
  if (!value) return "—";
  const date = value.slice(0, 10);
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
};

const requestRegion = (region: string | null | undefined) => region || NO_REGION;
const regionLabel = (region: string) => region === NO_REGION ? "Sin región" : region;

const describeError = (error: unknown) => error instanceof Error ? error.message : "Ocurrió un error inesperado.";

const DafaAvailabilityPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(PAGE_PERMISSIONS.availabilityVerification, user);
  const facilitiesQuery = useFacilitiesQuery();
  const allFacilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const facilities = useMemo(() => getFacilitiesAvailableToUser(allFacilities, user), [allFacilities, user]);
  const regions = useMemo(() => [...new Set(facilities.map((facility) => requestRegion(facility.region)))]
    .sort((a, b) => regionLabel(a).localeCompare(regionLabel(b), "es")), [facilities]);
  const facilityMap = useMemo(() => new Map(facilities.map((facility) => [facility.id, facility])), [facilities]);
  const initialRange = useMemo(() => getInitialDateRange(), []);
  const [dateFrom, setDateFrom] = useState(initialRange.from);
  const [dateTo, setDateTo] = useState(initialRange.to);
  const [selectedStatus, setSelectedStatus] = useState<DafaEstado | typeof ALL_STATUSES>("EN PROCESO");
  const requestsQuery = useDafaRequestsQuery(dateFrom, dateTo);
  const requests = requestsQuery.data;
  const visibleRequests = useMemo(
    () => (requests ?? []).filter((request) => selectedStatus === ALL_STATUSES || request.Estado === selectedStatus),
    [requests, selectedStatus],
  );
  const assignmentsQuery = useDafaRequestAssignmentsQuery(requests);
  const saveMutation = useSaveDafaRequestAssignmentMutation();
  const savedById = useMemo(() => new Map((assignmentsQuery.data ?? []).map((assignment) => [assignment.id, assignment])), [assignmentsQuery.data]);
  const [drafts, setDrafts] = useState<Record<number, { region?: string; facilityId?: string; fechaInicio?: string; fechaFin?: string }>>({});
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [overlaps, setOverlaps] = useState<ScheduledWorkOverlaps | null>(null);
  const [pendingRequest, setPendingRequest] = useState<DafaRequest | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);

  const getValues = (request: DafaRequest) => {
    const saved = savedById.get(request.id);
    const draft = drafts[request.id];
    const savedFacility = saved ? facilityMap.get(saved.instalacion_id) : undefined;
    return {
      region: draft?.region ?? (savedFacility ? requestRegion(savedFacility.region) : ALL),
      facilityId: draft?.facilityId ?? saved?.instalacion_id ?? ALL,
      fechaInicio: draft?.fechaInicio ?? saved?.fecha_inicio ?? "",
      fechaFin: draft?.fechaFin ?? saved?.fecha_fin ?? "",
    };
  };

  const updateDraft = (id: number, values: Partial<{ region: string; facilityId: string; fechaInicio: string; fechaFin: string }>) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...values } }));
  };

  const persistAssignment = async (request: DafaRequest, facilityId: string, fechaInicio: string, fechaFin: string) => {
    try {
      await saveMutation.mutateAsync({ request, instalacionId: facilityId, fechaInicio, fechaFin });
      toast.success(`Solicitud DAFA ${request.solicitud} vinculada a la instalación.`);
      setOverlapDialogOpen(false);
      setOverlaps(null);
      setPendingRequest(null);
    } catch (error) {
      toast.error(describeError(error));
    } finally {
      setCheckingId(null);
    }
  };

  const verifyAvailability = async (request: DafaRequest) => {
    const values = getValues(request);
    if (values.facilityId === ALL || !values.fechaInicio || !values.fechaFin) {
      toast.error("Selecciona una instalación y las fechas de inicio y fin.");
      return;
    }
    if (values.fechaFin < values.fechaInicio) {
      toast.error("La fecha final debe ser igual o posterior a la fecha inicial.");
      return;
    }
    setCheckingId(request.id);
    try {
      const result = await fetchScheduledWorkOverlaps(values.facilityId, values.fechaInicio, values.fechaFin);
      if (result.trabajos.length || result.eventos.length) {
        setOverlaps(result);
        setPendingRequest(request);
        setOverlapDialogOpen(true);
        setCheckingId(null);
        return;
      }
      await persistAssignment(request, values.facilityId, values.fechaInicio, values.fechaFin);
    } catch (error) {
      toast.error(describeError(error));
      setCheckingId(null);
    }
  };

  const confirmWithConflicts = () => {
    if (!pendingRequest) return;
    const values = getValues(pendingRequest);
    setCheckingId(pendingRequest.id);
    void persistAssignment(pendingRequest, values.facilityId, values.fechaInicio, values.fechaFin);
  };

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Calendario de eventos</p>
        <h1 className="mt-1 text-3xl font-semibold">Verificación de disponibilidades</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">Consulta solicitudes DAFA, vincula una instalación y verifica eventos autorizados e intervenciones programadas en las fechas indicadas.</p>
      </header>

      <Card>
        <CardHeader><CardTitle>Período de solicitudes DAFA</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div className="space-y-2"><Label htmlFor="dafa-date-from">Desde</Label><Input id="dafa-date-from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="dafa-date-to">Hasta</Label><Input id="dafa-date-to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="dafa-status">Estado</Label><Select value={selectedStatus} onValueChange={(status) => setSelectedStatus(status as DafaEstado | typeof ALL_STATUSES)}><SelectTrigger id="dafa-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL_STATUSES}>Todos los estados</SelectItem>{DAFA_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select></div>
          <Button variant="outline" onClick={() => void requestsQuery.refetch()} disabled={requestsQuery.isFetching || invalidRange}><RefreshCw className={requestsQuery.isFetching ? "animate-spin" : ""} />Actualizar</Button>
          {invalidRange && <p className="text-sm text-destructive sm:col-span-3">La fecha final debe ser igual o posterior a la fecha inicial.</p>}
        </CardContent>
      </Card>

      {facilitiesQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando instalaciones…</p> : facilitiesQuery.isError ? (
        <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar las instalaciones.</p><Button className="mt-3" variant="outline" onClick={() => void facilitiesQuery.refetch()}>Reintentar</Button></div>
      ) : !facilities.length ? <p className="py-8 text-center text-muted-foreground">No hay instalaciones disponibles dentro del alcance de tu usuario.</p> : requestsQuery.isLoading ? (
        <p className="py-10 text-center text-muted-foreground">Cargando solicitudes de DAFA…</p>
      ) : requestsQuery.isError ? (
        <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar las solicitudes DAFA.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{describeError(requestsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => void requestsQuery.refetch()}>Reintentar</Button></div>
      ) : assignmentsQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando instalaciones guardadas…</p> : assignmentsQuery.isError ? (
        <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar las instalaciones previamente vinculadas.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{describeError(assignmentsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => void assignmentsQuery.refetch()}>Reintentar</Button></div>
      ) : !requests?.length ? (
        <p className="py-10 text-center text-muted-foreground">No hay solicitudes DAFA en el período seleccionado.</p>
      ) : !visibleRequests.length ? (
        <p className="py-10 text-center text-muted-foreground">No hay solicitudes DAFA con el estado seleccionado en el período.</p>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Solicitudes DAFA</h2><Badge variant="outline">{visibleRequests.length} solicitudes</Badge></div>
          {visibleRequests.map((request) => {
            const values = getValues(request);
            const rowRegions = regions;
            const rowFacilities = values.region === ALL
              ? facilities
              : facilities.filter((facility) => requestRegion(facility.region) === values.region);
            const saved = savedById.get(request.id);
            const isSaved = Boolean(saved && saved.instalacion_id === values.facilityId && saved.fecha_inicio === values.fechaInicio && saved.fecha_fin === values.fechaFin);
            return (
              <Card key={request.id}>
                <CardHeader className="gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1"><CardTitle className="text-base">Solicitud {request.solicitud}</CardTitle><p className="text-sm text-muted-foreground">ID DAFA: {request.id} · {request.Solicitante || "Sin solicitante"}</p></div>
                  <Badge variant={request.Estado.startsWith("ATENDIDA") ? "default" : "secondary"}>{request.Estado}</Badge>
                </CardHeader>
                <CardContent className="space-y-5">
                  <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div><dt className="text-muted-foreground">Servicio</dt><dd className="font-medium">{request.Servicio}</dd></div>
                    <div><dt className="text-muted-foreground">FADN</dt><dd className="font-medium">{request.FADN}</dd></div>
                    <div><dt className="text-muted-foreground">Unidad administrativa</dt><dd className="font-medium">{request["Unidad Administrativa"]}</dd></div>
                    <div><dt className="text-muted-foreground">Fecha ingreso UA</dt><dd>{formatDate(request["Fecha ingreso UA"])}</dd></div>
                    <div><dt className="text-muted-foreground">Fecha proceso</dt><dd>{formatDate(request["Fecha proceso"])}</dd></div>
                    <div><dt className="text-muted-foreground">Fecha estado actual</dt><dd>{formatDate(request["Fecha estado actual"])}</dd></div>
                    {request["Motivo NFA"] && <div><dt className="text-muted-foreground">Motivo NFA</dt><dd>{request["Motivo NFA"]}</dd></div>}
                    {request.Observaciones && <div className="sm:col-span-2 lg:col-span-3"><dt className="text-muted-foreground">Observaciones</dt><dd className="whitespace-pre-wrap">{request.Observaciones}</dd></div>}
                  </dl>

                  <div className="grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-2"><Label htmlFor={`region-${request.id}`}>Región</Label><Select value={values.region} onValueChange={(region) => updateDraft(request.id, { region, facilityId: ALL })}><SelectTrigger id={`region-${request.id}`} className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL}>Todas las regiones</SelectItem>{rowRegions.map((region) => <SelectItem key={region} value={region}>{regionLabel(region)}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label htmlFor={`facility-${request.id}`}>Instalación deportiva</Label><Select value={values.facilityId} onValueChange={(facilityId) => {
                      const facility = facilityMap.get(facilityId);
                      updateDraft(request.id, { facilityId, ...(facility ? { region: requestRegion(facility.region) } : {}) });
                    }}><SelectTrigger id={`facility-${request.id}`} className="w-full"><SelectValue placeholder="Selecciona instalación" /></SelectTrigger><SelectContent><SelectItem value={ALL}>Todas las instalaciones</SelectItem>{rowFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label htmlFor={`start-${request.id}`}>Fecha de inicio del evento</Label><Input id={`start-${request.id}`} type="date" value={values.fechaInicio} onChange={(event) => updateDraft(request.id, { fechaInicio: event.target.value })} /></div>
                    <div className="space-y-2"><Label htmlFor={`end-${request.id}`}>Fecha de fin del evento</Label><Input id={`end-${request.id}`} type="date" value={values.fechaFin} onChange={(event) => updateDraft(request.id, { fechaFin: event.target.value })} /></div>
                  </div>
                  {saved && <p className="text-sm text-muted-foreground">Instalación guardada: {facilityMap.get(saved.instalacion_id)?.nombre_instalacion ?? "Instalación previamente vinculada"} · {formatDate(saved.fecha_inicio)} – {formatDate(saved.fecha_fin)}</p>}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">La verificación considera todas las horas del día para el período seleccionado.</p>
                    <Button onClick={() => void verifyAvailability(request)} disabled={!canEdit || checkingId === request.id || saveMutation.isPending || assignmentsQuery.isLoading}>
                      <CalendarCheck2 />{checkingId === request.id ? "Verificando…" : isSaved ? "Verificar y actualizar" : "Verificar disponibilidad"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      )}

      <Dialog open={overlapDialogOpen} onOpenChange={(open) => { setOverlapDialogOpen(open); if (!open) { setOverlaps(null); setPendingRequest(null); } }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-600" />Conflictos de disponibilidad</DialogTitle><DialogDescription>Se encontraron coincidencias para las fechas de esta solicitud DAFA. Puedes guardar la instalación y continuar con el proceso de todas formas.</DialogDescription></DialogHeader>
          {overlaps && <div className="max-h-72 space-y-4 overflow-y-auto">
            {overlaps.eventos.length > 0 && <section><h3 className="mb-2 font-medium">Eventos autorizados</h3><ul className="space-y-2 rounded-md border p-3 text-sm">{overlaps.eventos.map((event) => <li key={event.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{event.nombre_evento}</span><span className="block text-muted-foreground">{formatDate(event.fecha_inicio)} – {formatDate(event.fecha_fin)}</span></li>)}</ul></section>}
            {overlaps.trabajos.length > 0 && <section><h3 className="mb-2 font-medium">Intervenciones programadas</h3><ul className="space-y-2 rounded-md border p-3 text-sm">{overlaps.trabajos.map((work) => <li key={work.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{work.descripcion}</span><span className="block text-muted-foreground">{formatDate(work.fecha_inicio ?? "")} – {formatDate(work.fecha_fin ?? "")} · {work.area_responsable}</span></li>)}</ul></section>}
          </div>}
          <DialogFooter><Button variant="outline" onClick={() => setOverlapDialogOpen(false)}>Volver</Button><Button onClick={confirmWithConflicts} disabled={!pendingRequest || saveMutation.isPending}>{saveMutation.isPending ? "Guardando…" : "Guardar de todos modos"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DafaAvailabilityPage;

import { useMemo, useState } from "react";
import { CalendarCheck2, ClipboardCheck } from "lucide-react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { getDafaEntityType, getDafaSport } from "@/features/events/dafaMapping";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { ATTENDED_DAFA_STATUSES, type DafaEstado, type DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import { useDafaRequestAssignmentsQuery, useDafaRequestsQuery, useLinkedDafaRequestIdsQuery } from "@/queries/events/useDafaRequestsQuery";
import { useEventEntityTypesQuery, useSportsQuery } from "@/queries/events/useAuthorizedEventsQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

const ALL_STATUSES = "__todos_los_estados__";
const getGuatemalaToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
const getInitialRange = () => {
  const end = getGuatemalaToday();
  const start = new Date(`${end}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to: end };
};
const formatDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value || "—";
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
};
const formatMonth = (value: string) => {
  const [year, month] = value.split("-").map(Number);
  const label = new Intl.DateTimeFormat("es-GT", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} de ${year}`;
};
const requestMonth = (request: DafaRequest, assignment?: { fecha_inicio: string }) =>
  (assignment?.fecha_inicio ?? request["Fecha de solicitud"] ?? request["Fecha ingreso UA"] ?? request["Fecha inicio de evento"]).slice(0, 7);

const EventAuthorizationsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit: canEditEvents } = useGetPermissionsByPage(PAGE_PERMISSIONS.authorizedEvents, user);
  const { canView: canVerifyAvailability } = useGetPermissionsByPage(PAGE_PERMISSIONS.availabilityVerification, user);
  const initialRange = useMemo(() => getInitialRange(), []);
  const [dateFrom, setDateFrom] = useState(initialRange.from);
  const [dateTo, setDateTo] = useState(initialRange.to);
  const [selectedStatus, setSelectedStatus] = useState<DafaEstado | typeof ALL_STATUSES>(ALL_STATUSES);
  const [search, setSearch] = useState("");
  const requestsQuery = useDafaRequestsQuery(dateFrom, dateTo);
  const assignmentsQuery = useDafaRequestAssignmentsQuery(requestsQuery.data);
  const linkedIdsQuery = useLinkedDafaRequestIdsQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const sportsQuery = useSportsQuery();
  const entitiesQuery = useEventEntityTypesQuery();
  const facilities = useMemo(
    () => getFacilitiesAvailableToUser(facilitiesQuery.data ?? [], user),
    [facilitiesQuery.data, user],
  );
  const facilityMap = useMemo(() => new Map(facilities.map((facility) => [facility.id, facility])), [facilities]);
  const assignmentMap = useMemo(() => new Map((assignmentsQuery.data ?? []).map((item) => [item.solicitud, item])), [assignmentsQuery.data]);
  const linkedIds = useMemo(() => new Set(linkedIdsQuery.data ?? []), [linkedIdsQuery.data]);
  const sports = sportsQuery.data ?? [];
  const entities = entitiesQuery.data ?? [];
  const invalidRange = dateFrom > dateTo;
  const requests = useMemo(() => (requestsQuery.data ?? []).filter((request) => {
    if (!ATTENDED_DAFA_STATUSES.includes(request.Estado)) return false;
    if (selectedStatus !== ALL_STATUSES && request.Estado !== selectedStatus) return false;
    const assignment = assignmentMap.get(request.solicitud);
    if (assignment && !facilityMap.has(assignment.instalacion_id)) return false;
    const text = `${request.solicitud} ${request.Solicitante} ${request.FADN} ${request.Servicio}`.toLocaleLowerCase("es-GT");
    return !search.trim() || text.includes(search.trim().toLocaleLowerCase("es-GT"));
  }).sort((left, right) => {
    const leftAssignment = assignmentMap.get(left.solicitud);
    const rightAssignment = assignmentMap.get(right.solicitud);
    const leftDate = leftAssignment?.fecha_inicio ?? left["Fecha de solicitud"] ?? left["Fecha ingreso UA"] ?? left["Fecha inicio de evento"];
    const rightDate = rightAssignment?.fecha_inicio ?? right["Fecha de solicitud"] ?? right["Fecha ingreso UA"] ?? right["Fecha inicio de evento"];
    return leftDate.localeCompare(rightDate) || left.solicitud.localeCompare(right.solicitud);
  }), [requestsQuery.data, selectedStatus, assignmentMap, facilityMap, search]);
  const byMonth = useMemo(() => requests.reduce<Array<{ month: string; requests: DafaRequest[] }>>((groups, request) => {
    const month = requestMonth(request, assignmentMap.get(request.solicitud));
    const previous = groups.at(-1);
    if (previous?.month === month) previous.requests.push(request);
    else groups.push({ month, requests: [request] });
    return groups;
  }, []), [requests, assignmentMap]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Calendario de eventos</p>
        <h1 className="mt-1 text-3xl font-semibold">Autorizaciones de eventos</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">Solicitudes atendidas total o parcialmente en DAFA. Los estados se consultan en la API; cuando ya existe una verificación, también se muestran la instalación y las fechas guardadas.</p>
      </header>

      <Card>
        <CardHeader><CardTitle>Período de solicitudes DAFA</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr_1fr] sm:items-end">
          <div className="space-y-2"><Label htmlFor="authorization-from">Desde</Label><Input id="authorization-from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="authorization-to">Hasta</Label><Input id="authorization-to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="authorization-status">Estado</Label><Select value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as DafaEstado | typeof ALL_STATUSES)}><SelectTrigger id="authorization-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL_STATUSES}>Todos los atendidos</SelectItem>{ATTENDED_DAFA_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="authorization-search">Buscar solicitud</Label><Input id="authorization-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Número, solicitante o FADN" /></div>
          {invalidRange && <p className="text-sm text-destructive sm:col-span-4">La fecha final debe ser igual o posterior a la fecha inicial.</p>}
        </CardContent>
      </Card>

      {invalidRange ? <p className="py-8 text-center text-muted-foreground">Ajusta el período para consultar autorizaciones.</p> : requestsQuery.isLoading || assignmentsQuery.isLoading || linkedIdsQuery.isLoading || facilitiesQuery.isLoading ? (
        <p className="py-10 text-center text-muted-foreground">Cargando autorizaciones DAFA…</p>
      ) : requestsQuery.isError || assignmentsQuery.isError || linkedIdsQuery.isError || facilitiesQuery.isError ? (
        <div className="py-10 text-center"><p className="text-destructive">No se pudieron cargar las autorizaciones.</p><p className="mt-2 text-sm text-muted-foreground">{String(requestsQuery.error ?? assignmentsQuery.error ?? linkedIdsQuery.error ?? facilitiesQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => { void requestsQuery.refetch(); void assignmentsQuery.refetch(); void linkedIdsQuery.refetch(); void facilitiesQuery.refetch(); }}>Reintentar</Button></div>
      ) : requests.length === 0 ? (
        <Card><CardContent className="space-y-3 py-8 text-center"><p className="text-muted-foreground">No hay solicitudes atendidas total o parcialmente en el período seleccionado.</p><Button asChild variant="outline"><Link to="/home/verificacion-disponibilidad"><CalendarCheck2 />Ir a verificar disponibilidad</Link></Button></CardContent></Card>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-semibold">Solicitudes DAFA</h2><Badge variant="outline">{requests.length} autorizaciones</Badge></div>
          {byMonth.map(({ month, requests: monthlyRequests }) => (
            <Card key={month}>
              <CardHeader><CardTitle className="text-center text-2xl">{formatMonth(month)}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {monthlyRequests.map((request) => {
                  const assignment = assignmentMap.get(request.solicitud);
                  const facility = assignment ? facilityMap.get(assignment.instalacion_id) : undefined;
                  const sport = getDafaSport(request, sports);
                  const entity = getDafaEntityType(request, entities);
                  const registered = Boolean(assignment && linkedIds.has(assignment.id));
                  return (
                    <article key={request.solicitud} className="grid gap-4 rounded-lg border p-4 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-center">
                      <div className="space-y-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">Solicitud {request.solicitud}</h3><Badge variant="secondary">Sistema DAFA</Badge></div><p className="text-sm text-muted-foreground">{request.Estado} · {request.Solicitante || "Sin solicitante"}</p></div>
                      <div className="text-sm"><p className="font-medium">{facility?.nombre_instalacion ?? (assignment ? "Instalación fuera de tu alcance" : "Instalación pendiente de verificar")}</p><p className="text-muted-foreground">{assignment ? `${formatDate(assignment.fecha_inicio)} – ${formatDate(assignment.fecha_fin)}` : `Ingreso: ${formatDate(request["Fecha de solicitud"] ?? request["Fecha ingreso UA"] ?? request["Fecha inicio de evento"])}`}</p></div>
                      <div className="text-sm"><p>{request.Servicio}</p><p className="text-muted-foreground">{entity?.nombre ?? "Entidad sin catálogo"} · {sport?.nombre ?? (request.FADN === "Comité Paralímpico Guatemalteco" ? "Deporte por definir" : "Deporte sin catálogo")}</p></div>
                      {registered ? <Badge variant="outline">Evento registrado</Badge> : assignment ? canEditEvents ? <Button asChild><Link to={`/home/eventos-autorizados?completar_dafa_id=${encodeURIComponent(request.solicitud)}`}><ClipboardCheck />Completar evento</Link></Button> : <Badge variant="outline">Pendiente de completar</Badge> : canVerifyAvailability ? <Button asChild variant="outline"><Link to="/home/verificacion-disponibilidad"><CalendarCheck2 />Verificar disponibilidad</Link></Button> : <Badge variant="outline">Pendiente de verificar</Badge>}
                    </article>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
};

export default EventAuthorizationsPage;

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { usePurchaseVouchersQuery } from "@/queries/useValesQuery";
import {
  useCreateScheduledWorkSupervisorMutation,
  useDeleteScheduledWorkMutation,
  useSaveScheduledWorkMutation,
  useScheduledWorkOverlapsMutation,
  useScheduledWorkSupervisorsQuery,
  useScheduledWorksQuery,
  useUpdateScheduledWorkRealDatesMutation,
} from "@/queries/useScheduledWorksQuery";
import type {
  ScheduledWork,
  ScheduledWorkArea,
  ScheduledWorkInput,
  ScheduledWorkOverlaps,
  ScheduledWorkReferenceType,
  ScheduledWorkState,
  ScheduledWorkSupervisor,
} from "@/interfaces/scheduledWork.interface";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

const ALL = "__todas__";
const NO_REGION = "__sin_region__";
const NO_SUPERVISOR = "__sin_supervisor__";
const PAGE_SIZE = 25;
const GESTION_NACIONAL = "Subgerencia de Gestión Nacional";
const AREAS: ScheduledWorkArea[] = [
  GESTION_NACIONAL,
  "Subgerencia de Mantenimiento de Proyectos de Infraestructura",
  "Subgerencia de Planificación de Proyectos de Infraestructura",
];
const STATES: Array<{ value: ScheduledWorkState; label: string }> = [
  { value: "pendiente", label: "Pendiente" },
  { value: "ejecucion_confirmada", label: "Ejecución confirmada" },
  { value: "finalizado", label: "Finalizado" },
];

const getErrorCode = (error: unknown) =>
  error && typeof error === "object" && "code" in error ? String(error.code) : "";
const asMessage = (error: unknown) => getErrorCode(error) === "PGRST106"
  ? "Supabase no tiene expuesto el esquema «public» en el Data API."
  : error instanceof Error ? error.message : "Ocurrió un error inesperado.";
const regionKey = (region: string | null | undefined) => region || NO_REGION;
const regionLabel = (region: string) => region === NO_REGION ? "Sin región" : region;
const getGuatemalaToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const formatDate = (value: string | null) => {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
};
const getScheduleStatus = (work: ScheduledWork, today: string) => {
  if (work.estado === "finalizado") return "Finalizado";
  if (today < work.fecha_inicio) return "Programado";
  if (today <= work.fecha_fin) return "En tiempo de ejecución";
  return "Fuera de tiempo";
};
const getStateLabel = (state: ScheduledWorkState) =>
  STATES.find((option) => option.value === state)?.label ?? state;

const ScheduledInfrastructureWorksPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(PAGE_PERMISSIONS.scheduledInfrastructureWorks, user);
  const facilitiesQuery = useFacilitiesQuery();
  const supervisorsQuery = useScheduledWorkSupervisorsQuery();
  const allFacilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const facilities = useMemo(() => getFacilitiesAvailableToUser(allFacilities, user), [allFacilities, user]);
  const regions = useMemo(() => [...new Set(facilities.map((facility) => regionKey(facility.region)))]
    .sort((left, right) => regionLabel(left).localeCompare(regionLabel(right), "es")), [facilities]);
  const supervisors = useMemo(() => supervisorsQuery.data ?? [], [supervisorsQuery.data]);
  const supervisorMap = useMemo(() => new Map(supervisors.map((supervisor) => [supervisor.id, supervisor])), [supervisors]);

  const [selectedRegion, setSelectedRegion] = useState(ALL);
  const [selectedFacility, setSelectedFacility] = useState(ALL);
  const [selectedArea, setSelectedArea] = useState(ALL);
  const [selectedState, setSelectedState] = useState(ALL);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [today, setToday] = useState(getGuatemalaToday);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduledWork | null>(null);
  const [savingInput, setSavingInput] = useState<ScheduledWorkInput | null>(null);
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [overlapInfo, setOverlapInfo] = useState<ScheduledWorkOverlaps | null>(null);
  const [deleting, setDeleting] = useState<ScheduledWork | null>(null);
  const [editingRealDates, setEditingRealDates] = useState<ScheduledWork | null>(null);

  useEffect(() => {
    const searchTimeout = window.setTimeout(() => setDebouncedSearch(searchText), 300);
    return () => window.clearTimeout(searchTimeout);
  }, [searchText]);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(getGuatemalaToday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const regionFacilities = useMemo(() => selectedRegion === ALL
    ? facilities
    : facilities.filter((facility) => regionKey(facility.region) === selectedRegion), [facilities, selectedRegion]);
  const visibleFacilities = useMemo(() => selectedFacility === ALL
    ? regionFacilities
    : regionFacilities.filter((facility) => facility.id === selectedFacility), [regionFacilities, selectedFacility]);
  const facilityIds = useMemo(() => visibleFacilities.map((facility) => facility.id), [visibleFacilities]);
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const worksQuery = useScheduledWorksQuery({
    facilityIds,
    page,
    search: debouncedSearch,
    dateFrom,
    dateTo,
    area: selectedArea === ALL ? null : selectedArea as ScheduledWorkArea,
    state: selectedState === ALL ? null : selectedState as ScheduledWorkState,
  });
  const saveMutation = useSaveScheduledWorkMutation();
  const overlapsMutation = useScheduledWorkOverlapsMutation();
  const deleteMutation = useDeleteScheduledWorkMutation();
  const realDatesMutation = useUpdateScheduledWorkRealDatesMutation();
  const facilitiesMap = useMemo(() => new Map(facilities.map((facility) => [facility.id, facility])), [facilities]);
  const records = worksQuery.data?.records ?? [];
  const total = worksQuery.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (work: ScheduledWork) => {
    setEditing(work);
    setDialogOpen(true);
  };

  const saveWork = async (input: ScheduledWorkInput, forceOverlap: boolean) => {
    try {
      await saveMutation.mutateAsync({ values: input, forceOverlap });
      toast.success(input.id ? "Trabajo actualizado." : "Trabajo programado.");
      setOverlapDialogOpen(false);
      setDialogOpen(false);
      setSavingInput(null);
      setOverlapInfo(null);
    } catch (error) {
      if (getErrorCode(error) === "23P01" && !forceOverlap) {
        setOverlapDialogOpen(true);
      } else {
        toast.error(asMessage(error));
      }
    }
  };

  const handleSave = async (input: ScheduledWorkInput) => {
    setSavingInput(input);
    try {
      const overlaps = await overlapsMutation.mutateAsync({
        instalacionId: input.instalacion_id,
        fechaInicio: input.fecha_inicio,
        fechaFin: input.fecha_fin,
        excludeId: input.id ?? undefined,
      });
      if (overlaps.trabajos.length || overlaps.eventos.length > 0) {
        setOverlapInfo(overlaps);
        setOverlapDialogOpen(true);
        return;
      }
      await saveWork(input, false);
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const confirmOverlap = () => {
    if (savingInput) void saveWork(savingInput, true);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteMutation.mutateAsync(deleting.id);
      if (page > 0 && records.length === 1) setPage((current) => Math.max(0, current - 1));
      setDeleting(null);
      toast.success("Trabajo eliminado.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const saveRealDates = async (id: string, fechaRealInicio: string | null, fechaRealFin: string | null) => {
    try {
      await realDatesMutation.mutateAsync({ id, fechaRealInicio, fechaRealFin });
      setEditingRealDates(null);
      toast.success("Fechas reales actualizadas.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const changeRegion = (region: string) => {
    setSelectedRegion(region);
    setSelectedFacility(ALL);
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Infraestructura</p>
          <h1 className="mt-1 text-3xl font-semibold">Trabajos programados</h1>
          <p className="mt-2 text-muted-foreground">Programa y da seguimiento a las intervenciones en instalaciones deportivas.</p>
        </div>
        {canEdit && <Button onClick={openCreate}><Plus className="h-4 w-4" />Nuevo trabajo</Button>}
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Filter label="Región">
          <Select value={selectedRegion} onValueChange={changeRegion}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Todas las regiones" /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Todas las regiones</SelectItem>{regions.map((region) => <SelectItem key={region} value={region}>{regionLabel(region)}</SelectItem>)}</SelectContent>
          </Select>
        </Filter>
        <Filter label="Instalación">
          <Select value={selectedFacility} onValueChange={(value) => { setSelectedFacility(value); setPage(0); }}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Todas las instalaciones" /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Todas las instalaciones</SelectItem>{regionFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent>
          </Select>
        </Filter>
        <Filter label="Área responsable">
          <Select value={selectedArea} onValueChange={(value) => { setSelectedArea(value); setPage(0); }}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Todas las áreas" /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Todas</SelectItem>{AREAS.map((area) => <SelectItem key={area} value={area}>{area}</SelectItem>)}</SelectContent>
          </Select>
        </Filter>
        <Filter label="Estado">
          <Select value={selectedState} onValueChange={(value) => { setSelectedState(value); setPage(0); }}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Todos los estados" /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Todos</SelectItem>{STATES.map((state) => <SelectItem key={state.value} value={state.value}>{state.label}</SelectItem>)}</SelectContent>
          </Select>
        </Filter>
        <Filter label="Buscar">
          <Input value={searchText} onChange={(event) => { setSearchText(event.target.value); setPage(0); }} placeholder="Descripción o referencia" />
        </Filter>
        <Filter label="Desde fecha programada">
          <Input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(0); }} />
        </Filter>
        <Filter label="Hasta fecha programada">
          <Input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(0); }} />
        </Filter>
        {invalidDateRange && <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">La fecha final debe ser igual o posterior a la inicial.</p>}
      </section>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" />Registro de trabajos</CardTitle></CardHeader>
        <CardContent>
          {invalidDateRange ? <p className="py-8 text-center text-muted-foreground">Ajusta el rango de fechas para consultar trabajos.</p>
            : facilitiesQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando instalaciones…</p>
              : facilitiesQuery.isError ? <PageError message={asMessage(facilitiesQuery.error)} onRetry={() => void facilitiesQuery.refetch()} />
                : facilities.length === 0 ? <p className="py-8 text-center text-muted-foreground">No hay instalaciones disponibles dentro del alcance de tu usuario.</p>
                  : worksQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando trabajos…</p>
                    : worksQuery.isError ? <PageError message={asMessage(worksQuery.error)} onRetry={() => void worksQuery.refetch()} />
                      : records.length === 0 ? <p className="py-10 text-center text-muted-foreground">No hay trabajos para los filtros seleccionados.</p>
                        : <div className="overflow-x-auto">
                          <table className="w-full min-w-[1500px] text-sm">
                            <thead><tr className="border-b text-left text-muted-foreground">
                              <th className="px-3 py-3 font-medium">Trabajo</th><th className="px-3 py-3 font-medium">Instalación / región</th><th className="px-3 py-3 font-medium">Área responsable</th><th className="px-3 py-3 font-medium">Supervisor</th><th className="px-3 py-3 font-medium">Referencia</th><th className="px-3 py-3 font-medium">Fechas programadas</th><th className="px-3 py-3 font-medium">Fechas reales</th><th className="px-3 py-3 font-medium">Estatus</th><th className="px-3 py-3 font-medium">Estado</th><th className="px-3 py-3 font-medium">Registrado por</th><th className="px-3 py-3 text-right font-medium">Acciones</th>
                            </tr></thead>
                            <tbody>{records.map((work) => {
                              const facility = facilitiesMap.get(work.instalacion_id);
                              const status = getScheduleStatus(work, today);
                              const supervisor = work.supervisor_id ? supervisorMap.get(work.supervisor_id)?.nombre ?? "Supervisor" : "—";
                              return <tr key={work.id} className="border-b align-top last:border-0">
                                <td className="max-w-72 px-3 py-3"><span className="font-medium">{work.descripcion}</span>{work.traslape_confirmado && <span className="mt-1 block text-xs text-amber-700">Coincidencia confirmada</span>}</td>
                                <td className="px-3 py-3">{facility?.nombre_instalacion ?? "Instalación"}<span className="block text-xs text-muted-foreground">{work.region}</span></td>
                                <td className="max-w-64 px-3 py-3">{work.area_responsable}</td>
                                <td className="px-3 py-3">{supervisor}</td>
                                <td className="px-3 py-3">{work.tipo_referencia === "texto" ? "Requisición" : work.tipo_referencia === "vale" ? "Vale" : "Requisición"}<span className="block text-xs text-muted-foreground">{work.numero_referencia}</span></td>
                                <td className="whitespace-nowrap px-3 py-3">{formatDate(work.fecha_inicio)} – {formatDate(work.fecha_fin)}</td>
                                <td className="whitespace-nowrap px-3 py-3">{formatDate(work.fecha_real_inicio)} – {formatDate(work.fecha_real_fin)}</td>
                                <td className="px-3 py-3"><Badge variant={status === "Finalizado" ? "default" : status === "Fuera de tiempo" ? "destructive" : "secondary"}>{status}</Badge></td>
                                <td className="px-3 py-3">{getStateLabel(work.estado)}</td>
                                <td className="px-3 py-3">{work.registrado_nombre}</td>
                                <td className="whitespace-nowrap px-3 py-3 text-right"><div className="inline-flex gap-1">
                                  {canView && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Registrar fechas reales para ${work.descripcion}`} onClick={() => setEditingRealDates(work)}><CalendarClock /></Button>}
                                  {canEdit && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Editar ${work.descripcion}`} onClick={() => openEdit(work)}><Pencil /></Button>}
                                  {canDelete && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Eliminar ${work.descripcion}`} onClick={() => setDeleting(work)}><Trash2 className="text-destructive" /></Button>}
                                </div></td>
                              </tr>;
                            })}</tbody>
                          </table>
                        </div>}
          <div className="mt-4 flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">{total === 0 ? "0 trabajos" : `Mostrando ${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + records.length} de ${total} trabajos`}</p>
            <div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={page === 0 || worksQuery.isLoading}>Anterior</Button><span className="tabular-nums">Página {Math.min(page + 1, pageCount)} de {pageCount}</span><Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)} disabled={page + 1 >= pageCount || worksQuery.isLoading}>Siguiente</Button></div>
          </div>
        </CardContent>
      </Card>

      <ScheduledWorkDialog
        key={`${dialogOpen}-${editing?.id ?? "nuevo"}-${facilities.length}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        work={editing}
        facilities={facilities}
        supervisors={supervisors}
        canEdit={canEdit}
        isPending={saveMutation.isPending || overlapsMutation.isPending}
        onSave={handleSave}
      />

      <Dialog open={overlapDialogOpen} onOpenChange={(open) => { setOverlapDialogOpen(open); if (!open) { setSavingInput(null); setOverlapInfo(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Coincidencia de fechas</DialogTitle><DialogDescription>Esta instalación tiene trabajos o eventos programados en el período elegido. Revisa las coincidencias antes de confirmar.</DialogDescription></DialogHeader>
          {overlapInfo && overlapInfo.trabajos.length > 0 && <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">{overlapInfo.trabajos.map((work) => <li key={work.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{work.descripcion}</span><span className="block text-muted-foreground">{formatDate(work.fecha_inicio)} – {formatDate(work.fecha_fin)} · {work.area_responsable}</span></li>)}</ul>}
          {overlapInfo && overlapInfo.eventos.length > 0 && <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">{overlapInfo.eventos.map((event) => <li key={event.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{event.nombre_evento}</span><span className="block text-muted-foreground">{formatDate(event.fecha_inicio)} – {formatDate(event.fecha_fin)} · Evento autorizado</span></li>)}</ul>}
          <DialogFooter className="flex-col-reverse sm:flex-row"><Button type="button" variant="outline" onClick={() => setOverlapDialogOpen(false)}>Volver al trabajo</Button><Button type="button" onClick={confirmOverlap} disabled={!savingInput || saveMutation.isPending}>{saveMutation.isPending ? "Guardando…" : "Confirmar de todos modos"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeleting(null); }}>
        <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Eliminar trabajo programado</DialogTitle><DialogDescription>¿Deseas eliminar «{deleting?.descripcion}»? Se conservará una copia en la auditoría.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={() => setDeleting(null)} disabled={deleteMutation.isPending}>Cancelar</Button><Button type="button" variant="destructive" onClick={() => void confirmDelete()} disabled={deleteMutation.isPending}>{deleteMutation.isPending ? "Eliminando…" : "Sí, eliminar"}</Button></DialogFooter></DialogContent>
      </Dialog>

      <RealDatesDialog key={editingRealDates?.id ?? "no-work"} work={editingRealDates} isPending={realDatesMutation.isPending} onOpenChange={(open) => { if (!open && !realDatesMutation.isPending) setEditingRealDates(null); }} onSave={saveRealDates} />
    </div>
  );
};

const Filter = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="space-y-2"><Label>{label}</Label>{children}</div>;

const PageError = ({ message, onRetry }: { message: string; onRetry: () => void }) => <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar los datos.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{message}</p><Button className="mt-3" variant="outline" onClick={onRetry}>Reintentar</Button></div>;

const ScheduledWorkDialog = ({ open, onOpenChange, work, facilities, supervisors, canEdit, isPending, onSave }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  work: ScheduledWork | null;
  facilities: Array<{ id: string; nombre_instalacion: string; region: string }>;
  supervisors: ScheduledWorkSupervisor[];
  canEdit: boolean;
  isPending: boolean;
  onSave: (input: ScheduledWorkInput) => void;
}) => {
  const requisitionsQuery = useRequisicionesQuery([]);
  const vouchersQuery = usePurchaseVouchersQuery();
  const addSupervisorMutation = useCreateScheduledWorkSupervisorMutation();
  const initialFacility = facilities.find((facility) => facility.id === work?.instalacion_id) ?? facilities[0];
  const [selectedRegion, setSelectedRegion] = useState(regionKey(initialFacility?.region));
  const [selectedFacility, setSelectedFacility] = useState(work?.instalacion_id ?? facilities[0]?.id ?? "");
  const [area, setArea] = useState<ScheduledWorkArea>(work?.area_responsable ?? AREAS[1]);
  const [state, setState] = useState<ScheduledWorkState>(work?.estado ?? "pendiente");
  const [supervisorId, setSupervisorId] = useState(work?.supervisor_id ?? NO_SUPERVISOR);
  const [showAddSupervisor, setShowAddSupervisor] = useState(false);
  const [newSupervisorName, setNewSupervisorName] = useState("");
  const [referenceType, setReferenceType] = useState<ScheduledWorkReferenceType>(work?.tipo_referencia === "vale" ? "vale" : work?.tipo_referencia === "requisicion" ? "requisicion" : "texto");
  const [referenceValue, setReferenceValue] = useState(work?.numero_referencia ?? "");

  const formRegions = useMemo(() => [...new Set(facilities.map((facility) => regionKey(facility.region)))], [facilities]);
  const facilitiesInRegion = useMemo(() => facilities.filter((facility) => regionKey(facility.region) === selectedRegion), [facilities, selectedRegion]);
  const requisitions = useMemo(() => requisitionsQuery.data ?? [], [requisitionsQuery.data]);
  const requisitionMap = useMemo(() => new Map(requisitions.map((requisition) => [requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`, requisition])), [requisitions]);
  const vouchers = useMemo(() => vouchersQuery.data ?? [], [vouchersQuery.data]);
  const voucherMap = useMemo(() => new Map(vouchers.map((voucher) => [voucher.displayKey, voucher])), [vouchers]);
  const selectedApiReference = referenceType === "requisicion" ? requisitionMap.has(referenceValue) : voucherMap.has(referenceValue);
  const existingReference = Boolean(work && work.tipo_referencia === referenceType && work.numero_referencia === referenceValue);
  const referenceLoading = referenceType === "requisicion" ? requisitionsQuery.isLoading : vouchersQuery.isLoading;
  const referenceError = referenceType === "requisicion" ? requisitionsQuery.isError : vouchersQuery.isError;
  const nationalArea = area === GESTION_NACIONAL;
  const today = getGuatemalaToday();

  const addSupervisor = async () => {
    const name = newSupervisorName.trim();
    if (!name) return;
    try {
      const created = await addSupervisorMutation.mutateAsync(name);
      setSupervisorId(created.id);
      setNewSupervisorName("");
      setShowAddSupervisor(false);
      toast.success("Supervisor agregado.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fechaInicio = String(form.get("fecha_inicio") ?? "");
    const fechaFin = String(form.get("fecha_fin") ?? "");
    const descripcion = String(form.get("descripcion") ?? "").trim();
    const numeroReferencia = nationalArea
      ? (referenceType === "requisicion" ? requisitionMap.get(referenceValue) && referenceValue : voucherMap.get(referenceValue) && referenceValue) ?? (existingReference ? referenceValue : "")
      : String(form.get("numero_referencia") ?? "").trim();

    if (!selectedFacility || !fechaInicio || !fechaFin || fechaFin < fechaInicio) {
      toast.error("Seleccione una instalación y un rango de fechas válido.");
      return;
    }
    if (!descripcion) {
      toast.error("La descripción del trabajo es obligatoria.");
      return;
    }
    if (!numeroReferencia) {
      toast.error(nationalArea && referenceError ? "No se pudo cargar la referencia desde la API." : "Seleccione o ingrese una referencia.");
      return;
    }
    if (nationalArea && !selectedApiReference && !existingReference) {
      toast.error("Seleccione una requisición o vale disponible en la API.");
      return;
    }

    const facility = facilities.find((item) => item.id === selectedFacility);
    if (!facility || regionKey(facility.region) !== selectedRegion) {
      toast.error("La instalación no corresponde a la región seleccionada.");
      return;
    }

    onSave({
      id: work?.id ?? null,
      region: facility.region || "Sin región",
      instalacion_id: selectedFacility,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      descripcion,
      area_responsable: area,
      supervisor_id: supervisorId === NO_SUPERVISOR ? null : supervisorId,
      tipo_referencia: nationalArea ? referenceType : "texto",
      numero_referencia: numeroReferencia,
      estado: state,
    });
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle>{work ? "Editar trabajo programado" : "Programar trabajo"}</DialogTitle><DialogDescription>Registra la intervención, el área responsable y su referencia.</DialogDescription></DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Región"><Select value={selectedRegion} onValueChange={(value) => { setSelectedRegion(value); setSelectedFacility(facilities.find((facility) => regionKey(facility.region) === value)?.id ?? ""); }}><SelectTrigger className="w-full"><SelectValue placeholder="Selecciona región" /></SelectTrigger><SelectContent>{formRegions.map((region) => <SelectItem key={region} value={region}>{regionLabel(region)}</SelectItem>)}</SelectContent></Select></Field>
          <Field label="Instalación"><Select value={selectedFacility} onValueChange={setSelectedFacility}><SelectTrigger className="w-full"><SelectValue placeholder="Selecciona instalación" /></SelectTrigger><SelectContent>{facilitiesInRegion.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent></Select></Field>
          <Field label="Fecha de inicio"><Input name="fecha_inicio" type="date" defaultValue={work?.fecha_inicio ?? today} required /></Field>
          <Field label="Fecha de fin"><Input name="fecha_fin" type="date" defaultValue={work?.fecha_fin ?? today} min={undefined} required /></Field>
          <Field label="Área responsable"><Select value={area} onValueChange={(value) => { setArea(value as ScheduledWorkArea); setReferenceType(value === GESTION_NACIONAL ? "requisicion" : "texto"); setReferenceValue(""); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{AREAS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent></Select></Field>
          <Field label="Supervisor (opcional)"><Select value={supervisorId} onValueChange={setSupervisorId}><SelectTrigger className="w-full"><SelectValue placeholder="Sin supervisor" /></SelectTrigger><SelectContent><SelectItem value={NO_SUPERVISOR}>Sin supervisor</SelectItem>{supervisors.map((supervisor) => <SelectItem key={supervisor.id} value={supervisor.id}>{supervisor.nombre}</SelectItem>)}</SelectContent></Select><input type="hidden" name="supervisor_id" value={supervisorId === NO_SUPERVISOR ? "" : supervisorId} />{canEdit && <Button type="button" variant="link" className="h-auto px-0" onClick={() => setShowAddSupervisor((current) => !current)}><Plus className="mr-1 h-4 w-4" />Agregar supervisor</Button>}{showAddSupervisor && <div className="flex gap-2"><Input aria-label="Nombre del nuevo supervisor" value={newSupervisorName} onChange={(event) => setNewSupervisorName(event.target.value)} maxLength={160} placeholder="Nombre del supervisor" /><Button type="button" variant="outline" onClick={() => void addSupervisor()} disabled={addSupervisorMutation.isPending || !newSupervisorName.trim()}>{addSupervisorMutation.isPending ? "Agregando…" : "Agregar"}</Button></div>}</Field>
          {nationalArea ? <>
            <Field label="Tipo de referencia"><Select value={referenceType === "vale" ? "vale" : "requisicion"} onValueChange={(value) => { setReferenceType(value as ScheduledWorkReferenceType); setReferenceValue(""); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="requisicion">Requisición</SelectItem><SelectItem value="vale">Vale</SelectItem></SelectContent></Select></Field>
            <Field label={referenceType === "vale" ? "Vale" : "Requisición"}>
              <Select value={referenceValue} onValueChange={setReferenceValue}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona una referencia" /></SelectTrigger>
                <SelectContent>
                  {work && work.tipo_referencia === referenceType && !selectedApiReference && <SelectItem value={work.numero_referencia}>{work.numero_referencia} · No disponible en API</SelectItem>}
                  {referenceType === "requisicion"
                    ? requisitions.map((requisition) => {
                      const key = requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`;
                      return <SelectItem key={key} value={key}>{key} · {requisition.solicitante}</SelectItem>;
                    })
                    : vouchers.map((voucher) => <SelectItem key={voucher.displayKey} value={voucher.displayKey}>Vale {voucher.displayKey} · {voucher.applicant || "Solicitante no disponible"}</SelectItem>)}
                </SelectContent>
              </Select>
              {referenceLoading && <p className="text-xs text-muted-foreground">Cargando referencias…</p>}
              {referenceError && <p className="text-xs text-destructive">No se pudieron cargar las opciones de la API.</p>}
            </Field>
          </> : <Field label="Número de requisición o vale"><Input name="numero_referencia" maxLength={180} defaultValue={work?.tipo_referencia === "texto" ? work.numero_referencia : ""} required placeholder="Escribe el número de referencia" /></Field>}
          <Field label="Estado"><Select value={state} onValueChange={(value) => setState(value as ScheduledWorkState)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{STATES.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></Field>
        </div>
        <Field label="Descripción del trabajo"><Textarea name="descripcion" defaultValue={work?.descripcion ?? ""} maxLength={3000} rows={4} required placeholder="Describe los trabajos programados" /></Field>
        {(referenceLoading && nationalArea) && <p className="text-sm text-muted-foreground">Cargando información de requisiciones y vales…</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit" disabled={isPending || !selectedFacility || (nationalArea && referenceLoading)}>{isPending ? "Revisando…" : work ? "Guardar cambios" : "Programar trabajo"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
};

const RealDatesDialog = ({ work, isPending, onOpenChange, onSave }: {
  work: ScheduledWork | null;
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, fechaRealInicio: string | null, fechaRealFin: string | null) => void;
}) => {
  const [fechaInicio, setFechaInicio] = useState(work?.fecha_real_inicio ?? "");
  const [fechaFin, setFechaFin] = useState(work?.fecha_real_fin ?? "");
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!work) return;
    if (fechaFin && !fechaInicio) {
      toast.error("Registra la fecha real de inicio antes de la fecha real de fin.");
      return;
    }
    if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
      toast.error("La fecha real de fin debe ser igual o posterior al inicio.");
      return;
    }
    onSave(work.id, fechaInicio || null, fechaFin || null);
  };

  return <Dialog open={Boolean(work)} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Fechas reales de ejecución</DialogTitle><DialogDescription>{work?.descripcion}. Registrar el inicio confirma la ejecución; registrar el fin marca el trabajo como finalizado.</DialogDescription></DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Fecha real de inicio"><Input type="date" value={fechaInicio} onChange={(event) => { setFechaInicio(event.target.value); if (fechaFin && event.target.value && fechaFin < event.target.value) setFechaFin(""); }} /></Field>
        <Field label="Fecha real de fin"><Input type="date" value={fechaFin} min={fechaInicio || undefined} onChange={(event) => setFechaFin(event.target.value)} /></Field>
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancelar</Button><Button type="submit" disabled={isPending}>{isPending ? "Guardando…" : "Guardar fechas reales"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="space-y-2"><Label>{label}</Label>{children}</div>;

export default ScheduledInfrastructureWorksPage;

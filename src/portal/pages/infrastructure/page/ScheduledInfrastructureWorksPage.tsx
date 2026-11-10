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
import { useActiveFacilitiesQuery, useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { usePurchaseVouchersQuery } from "@/queries/useValesQuery";
import {
  useCreateScheduledWorkSupervisorMutation,
  useDeleteScheduledWorkMutation,
  useSaveScheduledWorkMutation,
  useScheduledWorkOverlapsMutation,
  useScheduledWorkSupervisorsQuery,
  useScheduledWorksQuery,
  useUpdateScheduledWorkScheduledDatesMutation,
  useUpdateScheduledWorkRealDatesMutation,
} from "@/queries/useScheduledWorksQuery";
import type {
  ScheduledWork,
  ScheduledWorkArea,
  ScheduledWorkInput,
  ScheduledWorkOverlaps,
  ScheduledWorkReferenceType,
  ScheduledWorkScheduledDatesInput,
  ScheduledWorkStatus,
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
const STATUSES: ScheduledWorkStatus[] = [
  "En espera de fecha de inicio",
  "A la espera de inicio",
  "Fuera de tiempo",
  "En ejecución",
  "Finalizado",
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
  if (work.fecha_real_fin) return "Finalizado";
  if (!work.fecha_inicio || !work.fecha_fin) return "En espera de fecha de inicio";
  if (!work.fecha_real_inicio && today > work.fecha_inicio) return "Fuera de tiempo";
  if (!work.fecha_real_inicio) return "A la espera de inicio";
  if (today > work.fecha_fin) return "Fuera de tiempo";
  return "En ejecución";
};

const ScheduledInfrastructureWorksPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(PAGE_PERMISSIONS.scheduledInfrastructureWorks, user);
  const facilitiesQuery = useFacilitiesQuery();
  const activeFacilitiesQuery = useActiveFacilitiesQuery();
  const supervisorsQuery = useScheduledWorkSupervisorsQuery();
  const allFacilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const facilities = useMemo(() => getFacilitiesAvailableToUser(allFacilities, user), [allFacilities, user]);
  const selectableFacilities = useMemo(
    () => getFacilitiesAvailableToUser(activeFacilitiesQuery.data ?? [], user),
    [activeFacilitiesQuery.data, user],
  );
  const regions = useMemo(() => [...new Set(facilities.map((facility) => regionKey(facility.region)))]
    .sort((left, right) => regionLabel(left).localeCompare(regionLabel(right), "es")), [facilities]);
  const supervisors = useMemo(() => supervisorsQuery.data ?? [], [supervisorsQuery.data]);
  const supervisorMap = useMemo(() => new Map(supervisors.map((supervisor) => [supervisor.id, supervisor])), [supervisors]);

  const [selectedRegion, setSelectedRegion] = useState(ALL);
  const [selectedFacility, setSelectedFacility] = useState(ALL);
  const [selectedArea, setSelectedArea] = useState(ALL);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedStatus, setSelectedStatus] = useState(ALL);
  const [page, setPage] = useState(0);
  const [today, setToday] = useState(getGuatemalaToday);
  const [editing, setEditing] = useState<ScheduledWork | null>(null);
  const [editingScheduledDates, setEditingScheduledDates] = useState<ScheduledWork | null>(null);
  const [overlapAction, setOverlapAction] = useState<{ kind: "work"; input: ScheduledWorkInput } | { kind: "dates"; input: ScheduledWorkScheduledDatesInput } | null>(null);
  const [overlapDialogOpen, setOverlapDialogOpen] = useState(false);
  const [overlapInfo, setOverlapInfo] = useState<ScheduledWorkOverlaps | null>(null);
  const [deleting, setDeleting] = useState<ScheduledWork | null>(null);
  const [editingRealDates, setEditingRealDates] = useState<ScheduledWork | null>(null);
  const editableFacilities = useMemo(() => {
    const currentFacility = editing
      ? facilities.find((facility) => facility.id === editing.instalacion_id)
      : undefined;

    if (currentFacility && !selectableFacilities.some((facility) => facility.id === currentFacility.id)) {
      return [currentFacility, ...selectableFacilities];
    }

    return selectableFacilities;
  }, [editing, facilities, selectableFacilities]);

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
    status: selectedStatus === ALL ? null : selectedStatus as ScheduledWorkStatus,
    today,
  });
  const saveMutation = useSaveScheduledWorkMutation();
  const overlapsMutation = useScheduledWorkOverlapsMutation();
  const deleteMutation = useDeleteScheduledWorkMutation();
  const realDatesMutation = useUpdateScheduledWorkRealDatesMutation();
  const scheduledDatesMutation = useUpdateScheduledWorkScheduledDatesMutation();
  const facilitiesMap = useMemo(() => new Map(facilities.map((facility) => [facility.id, facility])), [facilities]);
  const records = worksQuery.data?.records ?? [];
  const total = worksQuery.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const openEdit = (work: ScheduledWork) => {
    setEditing(work);
  };

  const saveWork = async (input: ScheduledWorkInput, forceOverlap: boolean): Promise<boolean> => {
    try {
      await saveMutation.mutateAsync({ values: input, forceOverlap });
      toast.success(input.id ? "Trabajo actualizado." : "Trabajo agregado.");
      setOverlapDialogOpen(false);
      setEditing(null);
      setOverlapAction(null);
      setOverlapInfo(null);
      return true;
    } catch (error) {
      if (getErrorCode(error) === "23P01" && !forceOverlap) {
        setOverlapDialogOpen(true);
      } else {
        toast.error(asMessage(error));
      }
      return false;
    }
  };

  const handleSave = async (input: ScheduledWorkInput) => {
    if (!input.id) {
      await saveWork(input, false);
      return;
    }
    const previousWork = records.find((work) => work.id === input.id);
    if (!previousWork?.fecha_inicio || !previousWork.fecha_fin) {
      await saveWork(input, false);
      return;
    }
    try {
      const overlaps = await overlapsMutation.mutateAsync({
        instalacionId: input.instalacion_id,
        fechaInicio: previousWork.fecha_inicio,
        fechaFin: previousWork.fecha_fin,
        excludeId: input.id ?? undefined,
      });
      if (overlaps.trabajos.length || overlaps.eventos.length > 0) {
        setOverlapInfo(overlaps);
        setOverlapAction({ kind: "work", input });
        setOverlapDialogOpen(true);
        return;
      }
      await saveWork(input, false);
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const handleAdd = async (input: ScheduledWorkInput) => saveWork(input, false);

  const saveScheduledDates = async (input: ScheduledWorkScheduledDatesInput, forceOverlap: boolean) => {
    try {
      await scheduledDatesMutation.mutateAsync({ values: input, forceOverlap });
      setOverlapDialogOpen(false);
      setOverlapAction(null);
      setOverlapInfo(null);
      setEditingScheduledDates(null);
      toast.success("Fechas programadas actualizadas.");
    } catch (error) {
      if (getErrorCode(error) === "23P01" && !forceOverlap) {
        setOverlapAction({ kind: "dates", input });
        setOverlapDialogOpen(true);
      } else {
        toast.error(asMessage(error));
      }
    }
  };

  const handleSaveScheduledDates = async (input: ScheduledWorkScheduledDatesInput) => {
    try {
      const work = editingScheduledDates;
      if (!work || work.id !== input.id) return;
      const overlaps = await overlapsMutation.mutateAsync({
        instalacionId: work.instalacion_id,
        fechaInicio: input.fecha_inicio,
        fechaFin: input.fecha_fin,
        excludeId: input.id,
      });
      if (overlaps.trabajos.length || overlaps.eventos.length > 0) {
        setOverlapInfo(overlaps);
        setOverlapAction({ kind: "dates", input });
        setOverlapDialogOpen(true);
        return;
      }
      await saveScheduledDates(input, false);
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  const confirmOverlap = () => {
    if (!overlapAction) return;
    if (overlapAction.kind === "work") void saveWork(overlapAction.input, true);
    else void saveScheduledDates(overlapAction.input, true);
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
      </header>

      {canEdit && <NewScheduledWorkForm
        regions={regions}
        regionFacilities={regionFacilities}
        selectableFacilities={selectableFacilities}
        supervisors={supervisors}
        selectedRegion={selectedRegion}
        selectedFacility={selectedFacility}
        selectedArea={selectedArea}
        onRegionChange={changeRegion}
        onFacilityChange={(value) => { setSelectedFacility(value || ALL); setPage(0); }}
        onAreaChange={(value) => { setSelectedArea(value || ALL); setPage(0); }}
        isPending={saveMutation.isPending || overlapsMutation.isPending}
        onAdd={handleAdd}
      />}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Filter label="Buscar">
          <Input value={searchText} onChange={(event) => { setSearchText(event.target.value); setPage(0); }} placeholder="Descripción o referencia" />
        </Filter>
        <Filter label="Desde fecha programada">
          <Input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(0); }} />
        </Filter>
        <Filter label="Hasta fecha programada">
          <Input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(0); }} />
        </Filter>
        <Filter label="Estatus">
          <Select value={selectedStatus} onValueChange={(value) => { setSelectedStatus(value); setPage(0); }}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Todos los estatus" /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Todos los estatus</SelectItem>{STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent>
          </Select>
        </Filter>
        {invalidDateRange && <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4">La fecha final debe ser igual o posterior a la inicial.</p>}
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
                        : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                          {records.map((work) => {
                            const facility = facilitiesMap.get(work.instalacion_id);
                            const status = getScheduleStatus(work, today);
                            const supervisor = work.supervisor_id ? supervisorMap.get(work.supervisor_id)?.nombre ?? "Supervisor" : "—";
                            const referenceLabel = work.tipo_referencia === "vale" ? "Vale" : "Requisición";
                            return <Card key={work.id} className="flex h-full flex-col">
                              <CardHeader className="space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                  <CardTitle className="text-base leading-snug">{work.descripcion}</CardTitle>
                                  <Badge className="shrink-0" variant={status === "Finalizado" ? "default" : status === "Fuera de tiempo" ? "destructive" : "secondary"}>{status}</Badge>
                                </div>
                                {work.traslape_confirmado && <Badge className="w-fit" variant="outline">Coincidencia confirmada</Badge>}
                              </CardHeader>
                              <CardContent className="flex flex-1 flex-col gap-4">
                                <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                                  <WorkInfo label="Instalación" value={facility?.nombre_instalacion ?? "Instalación"} />
                                  <WorkInfo label="Región" value={work.region} />
                                  <WorkInfo label="Área responsable" value={work.area_responsable} />
                                  <WorkInfo label="Supervisor" value={supervisor} />
                                  <WorkInfo label={referenceLabel} value={work.numero_referencia} />
                                  <WorkInfo label="Fechas programadas" value={`${formatDate(work.fecha_inicio)} – ${formatDate(work.fecha_fin)}`} />
                                  <WorkInfo label="Fechas reales" value={`${formatDate(work.fecha_real_inicio)} – ${formatDate(work.fecha_real_fin)}`} />
                                  <WorkInfo label="Registrado por" value={work.registrado_nombre} />
                                </dl>
                                <div className="mt-auto flex flex-wrap justify-end gap-2 border-t pt-3">
                                  {canEdit && <Button type="button" variant="outline" size="sm" aria-label={`Programar fechas para ${work.descripcion}`} onClick={() => setEditingScheduledDates(work)}><CalendarClock className="text-primary" />Fechas programadas</Button>}
                                  {canView && <Button type="button" variant="outline" size="sm" aria-label={`Registrar fechas reales para ${work.descripcion}`} onClick={() => setEditingRealDates(work)}><CalendarClock />Fechas reales</Button>}
                                  {canEdit && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Editar ${work.descripcion}`} onClick={() => openEdit(work)}><Pencil /></Button>}
                                  {canDelete && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Eliminar ${work.descripcion}`} onClick={() => setDeleting(work)}><Trash2 className="text-destructive" /></Button>}
                                </div>
                              </CardContent>
                            </Card>;
                          })}
                        </div>}
          <div className="mt-4 flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">{total === 0 ? "0 trabajos" : `Mostrando ${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + records.length} de ${total} trabajos`}</p>
            <div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={page === 0 || worksQuery.isLoading}>Anterior</Button><span className="tabular-nums">Página {Math.min(page + 1, pageCount)} de {pageCount}</span><Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)} disabled={page + 1 >= pageCount || worksQuery.isLoading}>Siguiente</Button></div>
          </div>
        </CardContent>
      </Card>

      <ScheduledWorkDialog
        key={`${editing?.id ?? "sin-edicion"}-${editableFacilities.length}`}
        open={Boolean(editing)}
        onOpenChange={(open) => { if (!open) setEditing(null); }}
        work={editing}
        facilities={editableFacilities}
        supervisors={supervisors}
        canEdit={canEdit}
        isPending={saveMutation.isPending || overlapsMutation.isPending}
        onSave={handleSave}
      />

      <ScheduledWorkDatesDialog
        key={editingScheduledDates?.id ?? "sin-fechas-programadas"}
        work={editingScheduledDates}
        isPending={scheduledDatesMutation.isPending || overlapsMutation.isPending}
        onOpenChange={(open) => { if (!open && !scheduledDatesMutation.isPending) setEditingScheduledDates(null); }}
        onSave={handleSaveScheduledDates}
      />

      <Dialog open={overlapDialogOpen} onOpenChange={(open) => { setOverlapDialogOpen(open); if (!open) { setOverlapAction(null); setOverlapInfo(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Coincidencia de fechas</DialogTitle><DialogDescription>Esta instalación tiene trabajos o eventos programados en el período elegido. Revisa las coincidencias antes de confirmar.</DialogDescription></DialogHeader>
          {overlapInfo && overlapInfo.trabajos.length > 0 && <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">{overlapInfo.trabajos.map((work) => <li key={work.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{work.descripcion}</span><span className="block text-muted-foreground">{formatDate(work.fecha_inicio)} – {formatDate(work.fecha_fin)} · {work.area_responsable}</span></li>)}</ul>}
          {overlapInfo && overlapInfo.eventos.length > 0 && <ul className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">{overlapInfo.eventos.map((event) => <li key={event.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="font-medium">{event.nombre_evento}</span><span className="block text-muted-foreground">{formatDate(event.fecha_inicio)} – {formatDate(event.fecha_fin)} · Evento autorizado</span></li>)}</ul>}
          <DialogFooter className="flex-col-reverse sm:flex-row"><Button type="button" variant="outline" onClick={() => setOverlapDialogOpen(false)}>Volver</Button><Button type="button" onClick={confirmOverlap} disabled={!overlapAction || saveMutation.isPending || scheduledDatesMutation.isPending}>{saveMutation.isPending || scheduledDatesMutation.isPending ? "Guardando…" : "Confirmar de todos modos"}</Button></DialogFooter>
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
const WorkInfo = ({ label, value }: { label: string; value: string }) => <div className="min-w-0"><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>;

const PageError = ({ message, onRetry }: { message: string; onRetry: () => void }) => <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar los datos.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{message}</p><Button className="mt-3" variant="outline" onClick={onRetry}>Reintentar</Button></div>;

const NewScheduledWorkForm = ({ regions, regionFacilities, selectableFacilities, supervisors, selectedRegion, selectedFacility, selectedArea, onRegionChange, onFacilityChange, onAreaChange, isPending, onAdd }: {
  regions: string[];
  regionFacilities: Array<{ id: string; nombre_instalacion: string; region: string }>;
  selectableFacilities: Array<{ id: string; nombre_instalacion: string; region: string }>;
  supervisors: ScheduledWorkSupervisor[];
  selectedRegion: string;
  selectedFacility: string;
  selectedArea: string;
  onRegionChange: (value: string) => void;
  onFacilityChange: (value: string) => void;
  onAreaChange: (value: string) => void;
  isPending: boolean;
  onAdd: (input: ScheduledWorkInput) => Promise<boolean>;
}) => {
  const requisitionsQuery = useRequisicionesQuery([]);
  const vouchersQuery = usePurchaseVouchersQuery();
  const addSupervisorMutation = useCreateScheduledWorkSupervisorMutation();
  const [supervisorId, setSupervisorId] = useState(NO_SUPERVISOR);
  const [showAddSupervisor, setShowAddSupervisor] = useState(false);
  const [newSupervisorName, setNewSupervisorName] = useState("");
  const [referenceType, setReferenceType] = useState<ScheduledWorkReferenceType>("requisicion");
  const [referenceValue, setReferenceValue] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [formFacility, setFormFacility] = useState("");
  const requisitions = requisitionsQuery.data ?? [];
  const requisitionMap = new Map(requisitions.map((requisition) => [requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`, requisition]));
  const vouchers = vouchersQuery.data ?? [];
  const voucherMap = new Map(vouchers.map((voucher) => [voucher.displayKey, voucher]));
  const nationalArea = selectedArea === GESTION_NACIONAL;
  const referenceLoading = referenceType === "requisicion" ? requisitionsQuery.isLoading : vouchersQuery.isLoading;
  const referenceError = referenceType === "requisicion" ? requisitionsQuery.isError : vouchersQuery.isError;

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const descripcion = String(form.get("descripcion") ?? "").trim();
    const numeroReferencia = nationalArea
      ? (referenceType === "requisicion" ? requisitionMap.get(referenceValue) && referenceValue : voucherMap.get(referenceValue) && referenceValue) ?? ""
      : String(form.get("numero_referencia") ?? "").trim();
    if (!formFacility || selectedArea === ALL) {
      toast.error("Seleccione la instalación y el área responsable.");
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
    const facility = selectableFacilities.find((item) => item.id === formFacility);
    if (!facility) {
      toast.error("Seleccione una instalación activa.");
      return;
    }
    const added = await onAdd({
      id: null,
      region: facility.region || "Sin región",
      instalacion_id: formFacility,
      descripcion,
      area_responsable: selectedArea as ScheduledWorkArea,
      supervisor_id: supervisorId === NO_SUPERVISOR ? null : supervisorId,
      tipo_referencia: nationalArea ? referenceType : "texto",
      numero_referencia: numeroReferencia,
    });
    if (added) {
      setSupervisorId(NO_SUPERVISOR);
      setReferenceValue("");
      setFormFacility("");
      setFormKey((value) => value + 1);
    }
  };

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5" />Agregar trabajo</CardTitle></CardHeader>
    <CardContent>
      <form key={formKey} onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Filter label="Región · filtra la tabla">
            <Select value={selectedRegion} onValueChange={onRegionChange}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona región" /></SelectTrigger>
              <SelectContent><SelectItem value={ALL}>Todas las regiones</SelectItem>{regions.map((region) => <SelectItem key={region} value={region}>{regionLabel(region)}</SelectItem>)}</SelectContent>
            </Select>
          </Filter>
          <Filter label="Instalación · filtra la tabla">
            <Select value={selectedFacility} onValueChange={onFacilityChange}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona instalación" /></SelectTrigger>
              <SelectContent><SelectItem value={ALL}>Todas las instalaciones</SelectItem>{regionFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent>
            </Select>
          </Filter>
          <Filter label="Área responsable · filtra la tabla">
            <Select value={selectedArea} onValueChange={(value) => { onAreaChange(value); setReferenceType(value === GESTION_NACIONAL ? "requisicion" : "texto"); setReferenceValue(""); }}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona área" /></SelectTrigger>
              <SelectContent><SelectItem value={ALL}>Todas las áreas</SelectItem>{AREAS.map((area) => <SelectItem key={area} value={area}>{area}</SelectItem>)}</SelectContent>
            </Select>
          </Filter>
          <Field label="Instalación a programar">
            <Select value={formFacility} onValueChange={setFormFacility}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona instalación activa" /></SelectTrigger>
              <SelectContent>{selectableFacilities.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion} · {facility.region || "Sin región"}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Supervisor (opcional)">
            <Select value={supervisorId} onValueChange={setSupervisorId}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Sin supervisor" /></SelectTrigger>
              <SelectContent><SelectItem value={NO_SUPERVISOR}>Sin supervisor</SelectItem>{supervisors.map((supervisor) => <SelectItem key={supervisor.id} value={supervisor.id}>{supervisor.nombre}</SelectItem>)}</SelectContent>
            </Select>
            {showAddSupervisor ? <div className="flex gap-2"><Input aria-label="Nombre del nuevo supervisor" value={newSupervisorName} onChange={(event) => setNewSupervisorName(event.target.value)} maxLength={160} placeholder="Nombre del supervisor" /><Button type="button" variant="outline" onClick={() => void addSupervisor()} disabled={addSupervisorMutation.isPending || !newSupervisorName.trim()}>{addSupervisorMutation.isPending ? "Agregando…" : "Guardar"}</Button></div>
              : <Button type="button" variant="link" className="h-auto px-0" onClick={() => setShowAddSupervisor(true)}><Plus className="mr-1 h-4 w-4" />Agregar supervisor</Button>}
          </Field>
          {nationalArea ? <>
            <Field label="Tipo de referencia"><Select value={referenceType} onValueChange={(value) => { setReferenceType(value as ScheduledWorkReferenceType); setReferenceValue(""); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="requisicion">Requisición</SelectItem><SelectItem value="vale">Vale</SelectItem></SelectContent></Select></Field>
            <Field label={referenceType === "vale" ? "Vale" : "Requisición"}>
              <Select value={referenceValue} onValueChange={setReferenceValue}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecciona una referencia" /></SelectTrigger>
                <SelectContent>{referenceType === "requisicion"
                  ? requisitions.map((requisition) => { const key = requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`; return <SelectItem key={key} value={key}>{key} · {requisition.solicitante}</SelectItem>; })
                  : vouchers.map((voucher) => <SelectItem key={voucher.displayKey} value={voucher.displayKey}>Vale {voucher.displayKey} · {voucher.applicant || "Solicitante no disponible"}</SelectItem>)}</SelectContent>
              </Select>
              {referenceLoading && <p className="text-xs text-muted-foreground">Cargando referencias…</p>}
              {referenceError && <p className="text-xs text-destructive">No se pudieron cargar las opciones de la API.</p>}
            </Field>
          </> : <Field label="Número de requisición o vale"><Input name="numero_referencia" maxLength={180} required placeholder="Escribe el número de referencia" /></Field>}
        </div>
        <Field label="Descripción del trabajo"><Textarea name="descripcion" maxLength={3000} rows={3} required placeholder="Describe el trabajo programado" /></Field>
        <div className="flex justify-end"><Button type="submit" disabled={isPending || !formFacility || selectedArea === ALL || (nationalArea && referenceLoading)}><Plus className="h-4 w-4" />{isPending ? "Agregando…" : "Agregar"}</Button></div>
      </form>
    </CardContent>
  </Card>;
};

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
    const descripcion = String(form.get("descripcion") ?? "").trim();
    const numeroReferencia = nationalArea
      ? (referenceType === "requisicion" ? requisitionMap.get(referenceValue) && referenceValue : voucherMap.get(referenceValue) && referenceValue) ?? (existingReference ? referenceValue : "")
      : String(form.get("numero_referencia") ?? "").trim();

    if (!selectedFacility) {
      toast.error("Seleccione una instalación.");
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
      descripcion,
      area_responsable: area,
      supervisor_id: supervisorId === NO_SUPERVISOR ? null : supervisorId,
      tipo_referencia: nationalArea ? referenceType : "texto",
      numero_referencia: numeroReferencia,
    });
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle>{work ? "Editar trabajo programado" : "Programar trabajo"}</DialogTitle><DialogDescription>Registra la intervención, el área responsable y su referencia.</DialogDescription></DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Región"><Select value={selectedRegion} onValueChange={(value) => { setSelectedRegion(value); setSelectedFacility(facilities.find((facility) => regionKey(facility.region) === value)?.id ?? ""); }}><SelectTrigger className="w-full"><SelectValue placeholder="Selecciona región" /></SelectTrigger><SelectContent>{formRegions.map((region) => <SelectItem key={region} value={region}>{regionLabel(region)}</SelectItem>)}</SelectContent></Select></Field>
          <Field label="Instalación"><Select value={selectedFacility} onValueChange={setSelectedFacility}><SelectTrigger className="w-full"><SelectValue placeholder="Selecciona instalación" /></SelectTrigger><SelectContent>{facilitiesInRegion.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent></Select></Field>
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
        </div>
        <Field label="Descripción del trabajo"><Textarea name="descripcion" defaultValue={work?.descripcion ?? ""} maxLength={3000} rows={4} required placeholder="Describe los trabajos programados" /></Field>
        {(referenceLoading && nationalArea) && <p className="text-sm text-muted-foreground">Cargando información de requisiciones y vales…</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit" disabled={isPending || !selectedFacility || (nationalArea && referenceLoading)}>{isPending ? "Guardando…" : "Guardar cambios"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
};

const ScheduledWorkDatesDialog = ({ work, isPending, onOpenChange, onSave }: {
  work: ScheduledWork | null;
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: ScheduledWorkScheduledDatesInput) => void;
}) => {
  const [fechaInicio, setFechaInicio] = useState(work?.fecha_inicio ?? "");
  const [fechaFin, setFechaFin] = useState(work?.fecha_fin ?? "");
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!work || !fechaInicio || !fechaFin) {
      toast.error("Ingrese la fecha programada de inicio y de fin.");
      return;
    }
    if (fechaFin < fechaInicio) {
      toast.error("La fecha final debe ser igual o posterior a la inicial.");
      return;
    }
    onSave({ id: work.id, fecha_inicio: fechaInicio, fecha_fin: fechaFin });
  };
  return <Dialog open={Boolean(work)} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Fechas programadas</DialogTitle><DialogDescription>{work?.descripcion}. Registra el inicio y el fin del trabajo.</DialogDescription></DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Fecha programada de inicio"><Input type="date" value={fechaInicio} onChange={(event) => setFechaInicio(event.target.value)} required /></Field>
        <Field label="Fecha programada de fin"><Input type="date" value={fechaFin} min={fechaInicio || undefined} onChange={(event) => setFechaFin(event.target.value)} required /></Field>
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancelar</Button><Button type="submit" disabled={isPending}>{isPending ? "Guardando…" : "Guardar fechas"}</Button></DialogFooter>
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

import { useCallback, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, Clock3, ListChecks } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthlyTimeline } from "@/components/timeline/MonthlyTimeline";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useFacilities } from "@/hooks/useFacilities";
import { useManualActivitiesQuery } from "@/queries/useManualActivitiesQuery";
import { useAuthStore } from "@/store/auth.store";
import {
  belongsToPalacioDeLosDeportes,
  getFacilitiesAvailableToUser,
} from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import MaintenanceActivityDetailDialog from "../MaintenanceActivityDetailDialog";
import {
  buildMaintenanceTasks,
  getMonthBounds,
  getMonthOptions,
  getYearOptions,
  MAINTENANCE_STATUS_COLORS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_OPTIONS,
  taskOverlapsMonth,
  type MaintenanceTask,
} from "../maintenanceScheduleGantt";

const currentYearValue = () => String(new Date().getFullYear());
const currentMonthValue = () => String(new Date().getMonth() + 1).padStart(2, "0");

const MaintenanceSchedulePage = () => {
  const user = useAuthStore((state) => state.user);
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [selectedFacilityId, setSelectedFacilityId] = useState("");
  const [selectedYear, setSelectedYear] = useState(currentYearValue);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [selectedTask, setSelectedTask] = useState<MaintenanceTask | null>(null);

  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();
  const { data, isLoading: isActivitiesLoading, isError } = useManualActivitiesQuery();

  const availableFacilities = useMemo(
    () => getFacilitiesAvailableToUser(facilitiesData, user),
    [facilitiesData, user],
  );
  const availableFacilityIds = useMemo(
    () => new Set(availableFacilities.map((facility) => facility.id)),
    [availableFacilities],
  );
  const facilitiesById = useMemo(
    () => new Map(availableFacilities.map((facility) => [facility.id, {
      nombre: facility.nombre_instalacion,
      region: facility.region,
    }])),
    [availableFacilities],
  );
  const canFilterByRegion = useMemo(
    () => belongsToPalacioDeLosDeportes(facilitiesData, user),
    [facilitiesData, user],
  );
  const regionOptions = useMemo(
    () => [...new Set(availableFacilities.map((facility) => facility.region))]
      .filter((region) => Boolean(region) && region.trim().toLowerCase() !== "oficinas centrales")
      .sort((a, b) => a.localeCompare(b, "es")),
    [availableFacilities],
  );
  const facilitiesForSelectedRegion = useMemo(
    () => !canFilterByRegion || selectedRegion === "all"
      ? availableFacilities
      : availableFacilities.filter((facility) => facility.region === selectedRegion),
    [availableFacilities, canFilterByRegion, selectedRegion],
  );

  const activeFacilityId = facilitiesForSelectedRegion.some(
    (facility) => facility.id === selectedFacilityId,
  )
    ? selectedFacilityId
    : (facilitiesForSelectedRegion[0]?.id ?? "");

  const permittedTasks = useMemo(
    () => buildMaintenanceTasks(
      data?.data ?? [],
      availableFacilityIds,
      facilitiesById,
    ),
    [availableFacilityIds, data?.data, facilitiesById],
  );
  const yearOptions = useMemo(() => getYearOptions(permittedTasks, new Date()), [permittedTasks]);
  const monthOptions = useMemo(() => getMonthOptions(), []);
  const selectedPeriod = `${selectedYear}-${selectedMonth}`;
  const visibleTasks = useMemo(() => {
    const { start, end } = getMonthBounds(selectedPeriod);

    return permittedTasks
      .filter((task) => !canFilterByRegion || selectedRegion === "all" || task.region === selectedRegion)
      .filter((task) => task.instalacionId === activeFacilityId)
      .filter((task) => taskOverlapsMonth(task, start, end))
      .sort((a, b) => a.start.getTime() - b.start.getTime() || a.text.localeCompare(b.text, "es"));
  }, [activeFacilityId, canFilterByRegion, permittedTasks, selectedPeriod, selectedRegion]);
  const summary = useMemo(
    () => ({
      total: visibleTasks.length,
      scheduled: visibleTasks.filter((task) => task.estado === "Programada").length,
      inProgress: visibleTasks.filter((task) => task.estado === "En ejecución").length,
      completed: visibleTasks.filter((task) => task.estado === "Finalizado").length,
      overdue: visibleTasks.filter((task) => task.estado === "Vencida").length,
    }),
    [visibleTasks],
  );
  const openTaskDetail = useCallback((task: MaintenanceTask) => setSelectedTask(task), []);
  const { start: monthStart, end: monthEnd } = getMonthBounds(selectedPeriod);
  const isLoading = isFacilitiesLoading || isActivitiesLoading;
  const timelineRows = useMemo(
    () => visibleTasks.map((task) => ({
      ...task,
      title: task.text,
      status: MAINTENANCE_STATUS_LABELS[task.estado],
      statusColor: MAINTENANCE_STATUS_COLORS[task.estado],
    })),
    [visibleTasks],
  );

  const handleRegionChange = (region: string) => {
    setSelectedRegion(region);
    const firstFacility = availableFacilities.find(
      (facility) => region === "all" || facility.region === region,
    );
    setSelectedFacilityId(firstFacility?.id ?? "");
  };

  if (isLoading) {
    return <div className="space-y-5"><Skeleton className="h-16 w-full" /><div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28 w-full" />)}</div><Skeleton className="h-140 w-full" /></div>;
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="space-y-4">
        <div><h1 className="text-2xl font-semibold tracking-tight">Cronograma de mantenimiento funcional</h1><p className="mt-1 text-sm text-muted-foreground">Seguimiento mensual de las actividades programadas en el Manual de Mantenimiento Funcional.</p></div>
        <div className={`grid w-full gap-3 ${canFilterByRegion ? "sm:grid-cols-2 xl:grid-cols-[180px_minmax(240px,1fr)_120px_180px]" : "sm:grid-cols-[minmax(240px,1fr)_120px_180px]"}`}>
          {canFilterByRegion && <div className="space-y-1.5"><label className="text-sm font-medium">Región</label><Select value={selectedRegion} onValueChange={handleRegionChange}><SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Seleccione una región" /></SelectTrigger><SelectContent><SelectItem value="all">Todas las regiones</SelectItem>{regionOptions.map((region) => <SelectItem key={region} value={region}>{region}</SelectItem>)}</SelectContent></Select></div>}
          <div className="space-y-1.5"><label className="text-sm font-medium">Instalación</label><Select value={activeFacilityId} onValueChange={setSelectedFacilityId} disabled={availableFacilities.length === 0}><SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Seleccione una instalación" /></SelectTrigger><SelectContent>{facilitiesForSelectedRegion.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><label className="text-sm font-medium">Año</label><Select value={selectedYear} onValueChange={setSelectedYear}><SelectTrigger className="w-full sm:w-28"><SelectValue /></SelectTrigger><SelectContent>{yearOptions.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><label className="text-sm font-medium">Mes</label><Select value={selectedMonth} onValueChange={setSelectedMonth}><SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger><SelectContent>{monthOptions.map((month) => <SelectItem key={month.value} value={month.value}><span className="capitalize">{month.label}</span></SelectItem>)}</SelectContent></Select></div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[{ label: "Actividades", value: summary.total, icon: ListChecks }, { label: "Programadas", value: summary.scheduled, icon: CalendarDays }, { label: "En ejecución", value: summary.inProgress, icon: Clock3 }, { label: "Finalizadas", value: summary.completed, icon: CheckCircle2 }, { label: "Vencidas", value: summary.overdue, icon: CalendarDays }].map((item) => <Card key={item.label}><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">{item.label}</p><p className="mt-1 text-2xl font-semibold">{item.value}</p></div><item.icon className="size-6 text-slate-500" /></CardContent></Card>)}
      </div>

      {isError ? <Card><CardContent className="p-6 text-sm text-red-600">No fue posible cargar las actividades del manual.</CardContent></Card> : availableFacilities.length === 0 ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No tienes instalaciones deportivas asignadas para consultar.</CardContent></Card> : <Card className="overflow-hidden"><CardHeader className="border-b"><CardTitle className="text-base">Detalle de actividades · {visibleTasks.length} actividad{visibleTasks.length === 1 ? "" : "es"}</CardTitle></CardHeader><CardContent className="p-0"><MonthlyTimeline rows={timelineRows} monthStart={monthStart} monthEnd={monthEnd} emptyMessage="Sin actividades para esta instalación y período." onSelect={openTaskDetail} /></CardContent></Card>}

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{MAINTENANCE_STATUS_OPTIONS.map((status) => <span key={status} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: MAINTENANCE_STATUS_COLORS[status] }} />{MAINTENANCE_STATUS_LABELS[status]}</span>)}</div>
      <MaintenanceActivityDetailDialog task={selectedTask} onOpenChange={(open) => { if (!open) setSelectedTask(null); }} />
    </div>
  );
};

export default MaintenanceSchedulePage;

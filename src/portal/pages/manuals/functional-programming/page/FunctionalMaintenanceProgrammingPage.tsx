import { useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  ListChecks,
  Search,
  TriangleAlert,
  Wrench,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  MonthlyTimeline,
  type MonthlyTimelineRow,
} from "@/components/timeline/MonthlyTimeline";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import {
  ALL_FILTER_VALUE,
  buildMaintenanceMetrics,
  EMPTY_PROGRAMMING_FILTERS,
  filterMaintenanceProgramaciones,
  getMonthBounds,
  getMonthLabel,
  getMonthOptions,
  getYearOptions,
  MAINTENANCE_STATUS_COLORS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_OPTIONS,
  parseDateOnly,
  type MaintenanceProgrammingFilterState,
} from "@/features/functionalMaintenance/helpers";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type {
  MaintenanceProgramacion,
  MaintenanceStatus,
} from "@/interfaces/functionalMaintenance.interface";
import {
  useMaintenanceCatalogsQuery,
  useMaintenanceProgramacionesQuery,
} from "@/queries/useFunctionalMaintenanceQuery";
import { useAuthStore } from "@/store/auth.store";
import { MaintenanceFinalizeDialog } from "../components/MaintenanceFinalizeDialog";
import { MaintenanceProgramacionDetailDialog } from "../components/MaintenanceProgramacionDetailDialog";
import { MaintenanceProgramacionFormDialog } from "../components/MaintenanceProgramacionFormDialog";
import { MaintenanceReassignDialog } from "../components/MaintenanceReassignDialog";

interface MaintenanceTimelineRow extends MonthlyTimelineRow {
  programacion: MaintenanceProgramacion;
}

const addDays = (date: Date, amount: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

const buildTimelineRows = (
  items: MaintenanceProgramacion[],
): MaintenanceTimelineRow[] =>
  items.flatMap((item, index) => {
    const start = parseDateOnly(item.fecha_inicio);
    const inclusiveEnd = parseDateOnly(item.fecha_fin);
    if (!start || !inclusiveEnd) return [];

    const end = addDays(inclusiveEnd, 1);

    return [
      {
        id: item.id,
        code: String(index + 1).padStart(2, "0"),
        title: item.trabajo_nombre,
        start,
        end: end <= start ? addDays(start, 1) : end,
        status: MAINTENANCE_STATUS_LABELS[item.estado],
        statusColor: MAINTENANCE_STATUS_COLORS[item.estado],
        programacion: item,
      },
    ];
  });

const MetricCard = ({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof ListChecks;
}) => (
  <Card>
    <CardContent className="flex items-center justify-between gap-3 p-5">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </div>
      <Icon className="size-6 text-muted-foreground" />
    </CardContent>
  </Card>
);

const UniqueOption = ({ value, label }: { value: string; label: string }) => (
  <SelectItem value={value}>{label}</SelectItem>
);

export const FunctionalMaintenanceProgrammingPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.functionalMaintenanceProgramming,
    user,
  );

  const catalogsQuery = useMaintenanceCatalogsQuery();
  const installations = useMemo(
    () => catalogsQuery.data?.instalaciones ?? [],
    [catalogsQuery.data],
  );

  const [selectedInstallationId, setSelectedInstallationId] = useState("");
  const [selectedYear, setSelectedYear] = useState(() =>
    String(new Date().getFullYear()),
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    String(new Date().getMonth()),
  );
  const [filters, setFilters] = useState<MaintenanceProgrammingFilterState>(
    EMPTY_PROGRAMMING_FILTERS,
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceProgramacion | null>(null);
  const [detail, setDetail] = useState<MaintenanceProgramacion | null>(null);
  const [finalizing, setFinalizing] = useState<MaintenanceProgramacion | null>(null);
  const [reassigning, setReassigning] = useState<MaintenanceProgramacion | null>(null);

  const effectiveInstallationId = useMemo(() => {
    if (installations.some((item) => item.id === selectedInstallationId)) {
      return selectedInstallationId;
    }

    return (
      installations.find((item) => item.es_activo)?.id ??
      installations[0]?.id ??
      ""
    );
  }, [installations, selectedInstallationId]);

  const bounds = useMemo(
    () => getMonthBounds(Number(selectedYear), Number(selectedMonth)),
    [selectedMonth, selectedYear],
  );

  const programmingQuery = useMaintenanceProgramacionesQuery({
    instalacionId: effectiveInstallationId,
    monthStart: bounds.startIso,
    monthEndExclusive: bounds.endExclusiveIso,
  });

  const programaciones = useMemo(
    () => programmingQuery.data ?? [],
    [programmingQuery.data],
  );

  const filtered = useMemo(
    () => filterMaintenanceProgramaciones(programaciones, filters),
    [filters, programaciones],
  );

  const metrics = useMemo(() => buildMaintenanceMetrics(filtered), [filtered]);
  const timelineRows = useMemo(() => buildTimelineRows(filtered), [filtered]);

  const responsibleOptions = useMemo(() => {
    const map = new Map<string, string>();
    programaciones.forEach((item) =>
      map.set(item.responsable_id, item.responsable_nombre),
    );
    return [...map.entries()].sort((left, right) =>
      left[1].localeCompare(right[1], "es", { sensitivity: "base" }),
    );
  }, [programaciones]);

  const workOptions = useMemo(() => {
    const map = new Map<string, string>();
    programaciones.forEach((item) => map.set(item.trabajo_id, item.trabajo_nombre));
    return [...map.entries()].sort((left, right) =>
      left[1].localeCompare(right[1], "es", { sensitivity: "base" }),
    );
  }, [programaciones]);

  const updateFilter = <Key extends keyof MaintenanceProgrammingFilterState>(
    key: Key,
    value: MaintenanceProgrammingFilterState[Key],
  ) => setFilters((previous) => ({ ...previous, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (programacion: MaintenanceProgramacion) => {
    setDetail(null);
    setEditing(programacion);
    setFormOpen(true);
  };

  const openFinalize = (programacion: MaintenanceProgramacion) => {
    setDetail(null);
    setFinalizing(programacion);
  };

  const openReassign = (programacion: MaintenanceProgramacion) => {
    setDetail(null);
    setReassigning(programacion);
  };

  const isLoading = catalogsQuery.isLoading;
  const isError = catalogsQuery.isError;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-130 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-destructive">
          No fue posible cargar el módulo de programación de mantenimiento funcional.
        </CardContent>
      </Card>
    );
  }

  const selectedInstallation = installations.find(
    (item) => item.id === effectiveInstallationId,
  );

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Programación de mantenimiento funcional
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Programe actividades por trabajo y área, y dé seguimiento a su estado con
            la fecha de Guatemala.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openCreate} disabled={installations.length === 0}>
            <CalendarPlus className="mr-2 size-4" />
            Nueva actividad
          </Button>
        )}
      </div>

      {installations.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No tienes instalaciones deportivas asignadas para programar mantenimiento.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Filtros</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Instalación</label>
                <Select
                  value={effectiveInstallationId || undefined}
                  onValueChange={setSelectedInstallationId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione una instalación" />
                  </SelectTrigger>
                  <SelectContent>
                    {installations.map((installation) => (
                      <SelectItem key={installation.id} value={installation.id}>
                        {installation.nombre}
                        {!installation.es_activo ? " (inactiva)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Período</label>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getMonthOptions().map((month) => (
                        <SelectItem key={month.value} value={month.value}>
                          <span className="capitalize">{month.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getYearOptions().map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Estado</label>
                <Select
                  value={filters.status}
                  onValueChange={(value) =>
                    updateFilter("status", value as MaintenanceStatus | "all")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_FILTER_VALUE}>Todos los estados</SelectItem>
                    {MAINTENANCE_STATUS_OPTIONS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {MAINTENANCE_STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Responsable</label>
                <Select
                  value={filters.responsableId}
                  onValueChange={(value) => updateFilter("responsableId", value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_FILTER_VALUE}>
                      Todos los responsables
                    </SelectItem>
                    {responsibleOptions.map(([value, label]) => (
                      <UniqueOption key={value} value={value} label={label} />
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Trabajo</label>
                <Select
                  value={filters.trabajoId}
                  onValueChange={(value) => updateFilter("trabajoId", value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_FILTER_VALUE}>Todos los trabajos</SelectItem>
                    {workOptions.map(([value, label]) => (
                      <UniqueOption key={value} value={value} label={label} />
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-sm font-medium">Buscar</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={filters.search}
                    onChange={(event) => updateFilter("search", event.target.value)}
                    placeholder="Trabajo, responsable, área u observaciones"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="flex items-end justify-start gap-2 md:col-span-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setFilters(EMPTY_PROGRAMMING_FILTERS)}
                >
                  Limpiar filtros
                </Button>
                <Badge variant="outline" className="mb-1.5">
                  {filtered.length} actividad{filtered.length === 1 ? "" : "es"} visible
                  {filtered.length === 1 ? "" : "s"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <MetricCard label="Actividades" value={metrics.total} icon={ListChecks} />
            <MetricCard
              label="Programadas"
              value={metrics.programadas}
              icon={CalendarDays}
            />
            <MetricCard
              label="En tiempo de ejecución"
              value={metrics.enEjecucion}
              icon={Clock3}
            />
            <MetricCard
              label="Fuera de tiempo"
              value={metrics.fueraDeTiempo}
              icon={TriangleAlert}
            />
            <MetricCard
              label="Finalizadas"
              value={metrics.finalizadas}
              icon={CheckCircle2}
            />
          </div>

          {programmingQuery.isError ? (
            <Card>
              <CardContent className="p-6 text-sm text-destructive">
                No fue posible cargar las actividades del período.
              </CardContent>
            </Card>
          ) : programmingQuery.isLoading ? (
            <Skeleton className="h-130 w-full" />
          ) : (
            <Card className="overflow-hidden">
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="size-4" />
                  {getMonthLabel(Number(selectedYear), Number(selectedMonth))} ·{" "}
                  {selectedInstallation?.nombre ?? "Instalación"}
                </CardTitle>
                <CardDescription>
                  {timelineRows.length} actividad
                  {timelineRows.length === 1 ? "" : "es"} en el período. Seleccione una
                  barra para ver el detalle.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <MonthlyTimeline
                  rows={timelineRows}
                  monthStart={bounds.start}
                  monthEnd={bounds.end}
                  emptyMessage="Sin actividades para la instalación y el período seleccionados."
                  onSelect={(row) => setDetail(row.programacion)}
                  renderStatus={(row) => (
                    <Badge variant="outline" className="gap-1.5 font-normal">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: row.statusColor }}
                      />
                      {row.status}
                    </Badge>
                  )}
                />
              </CardContent>
            </Card>
          )}

          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {MAINTENANCE_STATUS_OPTIONS.map((status) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: MAINTENANCE_STATUS_COLORS[status] }}
                />
                {MAINTENANCE_STATUS_LABELS[status]}
              </span>
            ))}
          </div>
        </>
      )}

      <MaintenanceProgramacionFormDialog
        open={formOpen}
        programacion={editing}
        catalogs={catalogsQuery.data ?? {
          instalaciones: [],
          trabajos: [],
          categorias: [],
          subcategorias: [],
          tipos_elemento: [],
        }}
        defaultInstallationId={effectiveInstallationId}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
      />

      <MaintenanceProgramacionDetailDialog
        programacion={detail}
        canEdit={canEdit}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
        onEdit={openEdit}
        onFinalize={openFinalize}
        onReassign={openReassign}
      />

      <MaintenanceFinalizeDialog
        open={Boolean(finalizing)}
        programacion={finalizing}
        onOpenChange={(open) => {
          if (!open) setFinalizing(null);
        }}
      />

      <MaintenanceReassignDialog
        open={Boolean(reassigning)}
        programacion={reassigning}
        onOpenChange={(open) => {
          if (!open) setReassigning(null);
        }}
      />
    </div>
  );
};

export default FunctionalMaintenanceProgrammingPage;

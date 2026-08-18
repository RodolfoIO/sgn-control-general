import { useCallback, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, Clock3, ListChecks } from "lucide-react";
import { Gantt, Willow } from "@svar-ui/react-gantt";
import type { IColumnConfig, ITask } from "@svar-ui/react-gantt";
import "@svar-ui/react-gantt/all.css";
import "./FacilityReportsGanttPage.css";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useFacilities } from "@/hooks/useFacilities";
import type { ReportStatus } from "@/interfaces/travels/travelInforms.interface";
import {
  useGetConfirmedTravelInformsQuery,
  useUpdateInformFacilityReportMutation,
} from "@/queries/travels/useTravelsQuery";
import { useAuthStore } from "@/store/auth.store";
import { toast } from "sonner";
import { getFacilitiesAvailableToUser } from "../helpers/facilityReportAccess";
import {
  buildFacilityReportTasks,
  getMonthBounds,
  getMonthOptions,
  getYearOptions,
  REPORT_STATUS_COLORS,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_OPTIONS,
  taskOverlapsMonth,
  type FacilityReportTask,
} from "../helpers/facilityReportGantt";

const currentYearValue = () => String(new Date().getFullYear());
const currentMonthValue = () =>
  String(new Date().getMonth() + 1).padStart(2, "0");

const ReportTaskBar = ({ data }: { data: ITask }) => {
  const status = data.estado as ReportStatus;
  const progress = Number(data.progress ?? 0);

  return (
    <div
      className="relative flex h-full w-full items-center overflow-hidden rounded px-2 text-xs font-semibold text-white"
      style={{ backgroundColor: REPORT_STATUS_COLORS[status] }}
      title={`${data.text} · ${REPORT_STATUS_LABELS[status]}`}
    >
      <span
        className="absolute inset-y-0 left-0 bg-black/15"
        style={{ width: `${progress}%` }}
      />
      <span className="relative truncate">{data.text}</span>
    </div>
  );
};

const FacilityReportsGanttPage = () => {
  const user = useAuthStore((state) => state.user);
  const [selectedFacilityId, setSelectedFacilityId] = useState("all");
  const [selectedYear, setSelectedYear] = useState(currentYearValue);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);

  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();
  const {
    data: confirmedInforms = [],
    isLoading: isInformsLoading,
    isError,
  } = useGetConfirmedTravelInformsQuery();
  const { mutateAsync: updateReportStatus } =
    useUpdateInformFacilityReportMutation();

  const availableFacilities = useMemo(
    () => getFacilitiesAvailableToUser(facilitiesData, user),
    [facilitiesData, user],
  );

  const availableFacilityIds = useMemo(
    () => new Set(availableFacilities.map((facility) => facility.id)),
    [availableFacilities],
  );

  const permittedTasks = useMemo(
    () =>
      buildFacilityReportTasks(
        confirmedInforms.filter((inform) => inform.es_confirmado),
        availableFacilityIds,
        "all",
      ),
    [availableFacilityIds, confirmedInforms],
  );

  const yearOptions = useMemo(
    () => getYearOptions(permittedTasks, new Date()),
    [permittedTasks],
  );
  const monthOptions = useMemo(() => getMonthOptions(), []);
  const selectedPeriod = `${selectedYear}-${selectedMonth}`;

  const visibleTasks = useMemo(() => {
    const { start, end } = getMonthBounds(selectedPeriod);

    return permittedTasks
      .filter(
        (task) =>
          selectedFacilityId === "all" ||
          task.instalacionId === selectedFacilityId,
      )
      .filter((task) => taskOverlapsMonth(task, start, end))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [permittedTasks, selectedFacilityId, selectedPeriod]);

  const summary = useMemo(
    () => ({
      total: visibleTasks.length,
      active: visibleTasks.filter((task) =>
        ["en curso", "en ejecucion"].includes(task.estado),
      ).length,
      completed: visibleTasks.filter((task) => task.estado === "finalizada")
        .length,
      overdue: visibleTasks.filter(
        (task) => task.estado === "fuera de tiempo",
      ).length,
    }),
    [visibleTasks],
  );

  const handleStatusChange = useCallback(
    async (reportId: string, estado: ReportStatus) => {
      try {
        setUpdatingReportId(reportId);
        await updateReportStatus({ id: reportId, estado });
        toast.success("Estado del reporte actualizado");
      } catch (error) {
        console.error("Error actualizando el estado del reporte:", error);
        toast.error("No fue posible actualizar el estado");
      } finally {
        setUpdatingReportId(null);
      }
    },
    [updateReportStatus],
  );

  const columns = useMemo<IColumnConfig[]>(
    () => [
      {
        id: "text",
        header: "Reporte",
        width: 260,
        sort: true,
      },
      {
        id: "prioridad",
        header: "Prioridad",
        width: 90,
        align: "center",
        sort: true,
        cell: ({ row }) => {
          const task = row as unknown as FacilityReportTask;
          return <span className="capitalize">{task.prioridad}</span>;
        },
      },
      {
        id: "estado",
        header: "Estado",
        width: 170,
        sort: true,
        cell: ({ row }) => {
          const task = row as unknown as FacilityReportTask;
          return (
            <select
              aria-label={`Estado de ${task.text}`}
              className="h-8 w-full rounded-md border bg-white px-2 text-xs capitalize"
              disabled={updatingReportId === task.id}
              value={task.estado}
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => {
                event.stopPropagation();
                void handleStatusChange(
                  task.id,
                  event.target.value as ReportStatus,
                );
              }}
            >
              {REPORT_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {REPORT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          );
        },
      },
    ],
    [handleStatusChange, updatingReportId],
  );

  const { start: monthStart, end: monthEnd } = getMonthBounds(selectedPeriod);
  const isLoading = isFacilitiesLoading || isInformsLoading;
  const allFacilitiesLabel = user?.rol.toLowerCase().includes("coordinador")
    ? "Todas las instalaciones"
    : "Todas mis instalaciones";

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-[560px] w-full" />
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Cronograma de reportes de instalaciones
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Seguimiento mensual de reportes pertenecientes a informes de visita
            confirmados.
          </p>
        </div>

        <div className="grid w-full gap-3 sm:grid-cols-[minmax(240px,1fr)_120px_180px] xl:w-auto">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Instalación</label>
            <Select
              value={selectedFacilityId}
              onValueChange={setSelectedFacilityId}
              disabled={availableFacilities.length === 0}
            >
              <SelectTrigger className="w-full sm:w-72">
                <SelectValue placeholder="Seleccione una instalación" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{allFacilitiesLabel}</SelectItem>
                {availableFacilities.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id}>
                    {facility.nombre_instalacion}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Año</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-full sm:w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Mes</label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthOptions.map((month) => (
                  <SelectItem key={month.value} value={month.value}>
                    <span className="capitalize">{month.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Reportes", value: summary.total, icon: ListChecks },
          { label: "En seguimiento", value: summary.active, icon: Clock3 },
          { label: "Finalizados", value: summary.completed, icon: CheckCircle2 },
          { label: "Fuera de tiempo", value: summary.overdue, icon: CalendarDays },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-2xl font-semibold">{item.value}</p>
              </div>
              <item.icon className="size-6 text-slate-500" />
            </CardContent>
          </Card>
        ))}
      </div>

      {isError ? (
        <Card>
          <CardContent className="p-6 text-sm text-red-600">
            No fue posible cargar los reportes confirmados.
          </CardContent>
        </Card>
      ) : availableFacilities.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No tienes instalaciones deportivas asignadas para consultar.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="border-b">
            <CardTitle className="text-base">
              Diagrama de Gantt · {visibleTasks.length} reporte
              {visibleTasks.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="facility-reports-gantt relative h-[590px] min-w-0 overflow-hidden bg-white">
              <Willow>
                <Gantt
                  tasks={visibleTasks}
                  links={[]}
                  columns={columns}
                  start={monthStart}
                  end={monthEnd}
                  scales={[
                    {
                      unit: "month",
                      step: 1,
                      format: (date) =>
                        new Intl.DateTimeFormat("es-GT", {
                          month: "long",
                          year: "numeric",
                        }).format(date),
                    },
                    {
                      unit: "day",
                      step: 1,
                      format: (date) => String(date.getDate()),
                    },
                  ]}
                  cellWidth={38}
                  cellHeight={48}
                  scaleHeight={32}
                  gridWidth={520}
                  cellBorders="full"
                  readonly
                  taskTemplate={ReportTaskBar}
                />
              </Willow>
              {visibleTasks.length === 0 && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/90 px-6 text-center">
                  <div className="max-w-sm rounded-xl border border-dashed bg-slate-50 px-6 py-8 shadow-sm">
                    <CalendarDays className="mx-auto mb-3 size-8 text-slate-400" />
                    <p className="font-medium text-slate-700">
                      Sin reportes para este período
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Selecciona otra instalación, mes o año para consultar el
                      cronograma.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {REPORT_STATUS_OPTIONS.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: REPORT_STATUS_COLORS[status] }}
            />
            {REPORT_STATUS_LABELS[status]}
          </span>
        ))}
      </div>
    </div>
  );
};

export default FacilityReportsGanttPage;

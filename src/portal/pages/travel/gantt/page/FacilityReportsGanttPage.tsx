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
import {
  belongsToPalacioDeLosDeportes,
  getFacilitiesAvailableToUser,
} from "../helpers/facilityReportAccess";
import ReportDetailDialog from "../components/ReportDetailDialog";
import CompleteReportDialog from "../components/CompleteReportDialog";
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

const ReportTaskBar = ({
  data,
  onOpen,
}: {
  data: ITask;
  onOpen: (task: FacilityReportTask) => void;
}) => {
  const status = data.estado as ReportStatus;
  const progress = Number(data.progress ?? 0);
  const task = data as FacilityReportTask;

  return (
    <button
      type="button"
      className="relative flex h-full w-full items-center overflow-hidden rounded px-2 text-xs font-semibold text-white"
      style={{ backgroundColor: REPORT_STATUS_COLORS[status] }}
      title={`${task.instalacion} · ${data.text} · ${REPORT_STATUS_LABELS[status]}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(task);
      }}
    >
      <span
        className="absolute inset-y-0 left-0 bg-black/15"
        style={{ width: `${progress}%` }}
      />
      <span className="relative truncate">{data.text}</span>
    </button>
  );
};

const FacilityReportsGanttPage = () => {
  const user = useAuthStore((state) => state.user);
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [selectedFacilityId, setSelectedFacilityId] = useState("all");
  const [selectedYear, setSelectedYear] = useState(currentYearValue);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] =
    useState<FacilityReportTask | null>(null);
  const [reportPendingCompletion, setReportPendingCompletion] =
    useState<FacilityReportTask | null>(null);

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

  const canFilterByRegion = useMemo(
    () => belongsToPalacioDeLosDeportes(facilitiesData, user),
    [facilitiesData, user],
  );

  const regionOptions = useMemo(
    () =>
      [...new Set(availableFacilities.map((facility) => facility.region))]
        .filter(
          (region) =>
            Boolean(region) &&
            region.trim().toLowerCase() !== "oficinas centrales",
        )
        .sort((a, b) => a.localeCompare(b, "es")),
    [availableFacilities],
  );

  const facilitiesForSelectedRegion = useMemo(
    () =>
      !canFilterByRegion || selectedRegion === "all"
        ? availableFacilities
        : availableFacilities.filter(
            (facility) => facility.region === selectedRegion,
          ),
    [availableFacilities, canFilterByRegion, selectedRegion],
  );

  const permittedTasks = useMemo(
    () =>
      buildFacilityReportTasks(
        confirmedInforms.filter((inform) => inform.es_confirmado),
        availableFacilityIds,
        "all",
        new Map(
          availableFacilities.map((facility) => [facility.id, facility.region]),
        ),
      ),
    [availableFacilities, availableFacilityIds, confirmedInforms],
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
          !canFilterByRegion ||
          selectedRegion === "all" ||
          task.region === selectedRegion,
      )
      .filter(
        (task) =>
          selectedFacilityId === "all" ||
          task.instalacionId === selectedFacilityId,
      )
      .filter((task) => taskOverlapsMonth(task, start, end))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [
    canFilterByRegion,
    permittedTasks,
    selectedFacilityId,
    selectedPeriod,
    selectedRegion,
  ]);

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
    async (
      reportId: string,
      estado: ReportStatus,
      observacionFinalizado?: string,
      urlImagenFinalizado?: string,
    ): Promise<boolean> => {
      try {
        setUpdatingReportId(reportId);
        await updateReportStatus({
          id: reportId,
          estado,
          ...(estado === "finalizada"
              ? {
                observacion_finalizado: observacionFinalizado,
                url_imagen_despues: urlImagenFinalizado,
                updated_at: new Date().toISOString(),
              }
            : {}),
        });
        toast.success("Estado del reporte actualizado");
        return true;
      } catch (error) {
        console.error("Error actualizando el estado del reporte:", error);
        toast.error("No fue posible actualizar el estado");
        return false;
      } finally {
        setUpdatingReportId(null);
      }
    },
    [updateReportStatus],
  );

  const openReportDetail = useCallback((task: FacilityReportTask) => {
    setSelectedReport(task);
  }, []);

  const handleCompletionConfirm = useCallback(
    async (completedWork: string, evidenceUrl: string) => {
      if (!reportPendingCompletion) return;

      const wasUpdated = await handleStatusChange(
        reportPendingCompletion.id,
        "finalizada",
        completedWork,
        evidenceUrl,
      );
      if (wasUpdated) setReportPendingCompletion(null);
    },
    [handleStatusChange, reportPendingCompletion],
  );

  const taskTemplate = useCallback(
    ({ data }: { data: ITask }) => (
      <ReportTaskBar data={data} onOpen={openReportDetail} />
    ),
    [openReportDetail],
  );

  const columns = useMemo<IColumnConfig[]>(
    () => [
      {
        id: "text",
        header: "Reporte",
        width: 240,
        sort: true,
        cell: ({ row }) => {
          const task = row as unknown as FacilityReportTask;
          return (
            <button
              type="button"
              className="w-full truncate text-left font-medium text-slate-700 hover:text-blue-700 hover:underline"
              title={`Ver detalle de ${task.text}`}
              onClick={(event) => {
                event.stopPropagation();
                openReportDetail(task);
              }}
            >
              {task.text}
            </button>
          );
        },
      },
      {
        id: "instalacion",
        header: "Instalación deportiva",
        width: 210,
        sort: true,
        cell: ({ row }) => {
          const task = row as unknown as FacilityReportTask;
          return (
            <span className="block w-full truncate" title={task.instalacion}>
              {task.instalacion}
            </span>
          );
        },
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
                const status = event.target.value as ReportStatus;
                if (status === "finalizada" && task.estado !== "finalizada") {
                  setReportPendingCompletion(task);
                  return;
                }

                void handleStatusChange(task.id, status);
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
    [handleStatusChange, openReportDetail, updatingReportId],
  );

  const { start: monthStart, end: monthEnd } = getMonthBounds(selectedPeriod);
  const isLoading = isFacilitiesLoading || isInformsLoading;
  const allFacilitiesLabel = user?.rol.toLowerCase().includes("coordinador")
    ? "Todas las instalaciones"
    : "Todas mis instalaciones";

  const handleRegionChange = (region: string) => {
    setSelectedRegion(region);
    setSelectedFacilityId("all");
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-140 w-full" />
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

        <div
          className={`grid w-full gap-3 xl:w-auto ${
            canFilterByRegion
              ? "sm:grid-cols-2 xl:grid-cols-[180px_minmax(240px,1fr)_120px_180px]"
              : "sm:grid-cols-[minmax(240px,1fr)_120px_180px]"
          }`}
        >
          {canFilterByRegion && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Región</label>
              <Select
                value={selectedRegion}
                onValueChange={handleRegionChange}
              >
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue placeholder="Seleccione una región" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las regiones</SelectItem>
                  {regionOptions.map((region) => (
                    <SelectItem key={region} value={region}>
                      {region}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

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
                {facilitiesForSelectedRegion.map((facility) => (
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
              Detalle de reportes · {visibleTasks.length} reporte
              {visibleTasks.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="facility-reports-gantt relative h-147.5 min-w-0 overflow-hidden bg-white">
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
                  gridWidth={730}
                  cellBorders="full"
                  readonly
                  taskTemplate={taskTemplate}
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

      <ReportDetailDialog
        task={selectedReport}
        onOpenChange={(open) => {
          if (!open) setSelectedReport(null);
        }}
      />
      <CompleteReportDialog
        key={reportPendingCompletion?.id ?? "complete-report"}
        open={Boolean(reportPendingCompletion)}
        reportName={reportPendingCompletion?.text ?? ""}
        defaultUrl={reportPendingCompletion?.report.url_imagen_despues}
        isSubmitting={
          reportPendingCompletion !== null &&
          updatingReportId === reportPendingCompletion.id
        }
        onOpenChange={(open) => {
          if (!open && updatingReportId === null) {
            setReportPendingCompletion(null);
          }
        }}
        onConfirm={handleCompletionConfirm}
      />
    </div>
  );
};

export default FacilityReportsGanttPage;

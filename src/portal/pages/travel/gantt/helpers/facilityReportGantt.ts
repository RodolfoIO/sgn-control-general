import type {
  ReportStatus,
  TravelInform,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";

export interface FacilityReportTask {
  id: string;
  text: string;
  start: Date;
  end: Date;
  progress: number;
  estado: ReportStatus;
  prioridad: string;
  instalacionId: string;
  instalacion: string;
  responsable: string;
  report: TravelInformReport;
}

export const REPORT_STATUS_OPTIONS: ReportStatus[] = [
  "pendiente",
  "en curso",
  "en ejecucion",
  "finalizada",
  "fuera de tiempo",
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  pendiente: "Pendiente",
  "en curso": "En curso",
  "en ejecucion": "En ejecución",
  finalizada: "Finalizada",
  "fuera de tiempo": "Fuera de tiempo",
};

export const REPORT_STATUS_COLORS: Record<ReportStatus, string> = {
  pendiente: "#94a3b8",
  "en curso": "#3b82f6",
  "en ejecucion": "#f59e0b",
  finalizada: "#22c55e",
  "fuera de tiempo": "#ef4444",
};

const REPORT_STATUS_PROGRESS: Record<ReportStatus, number> = {
  pendiente: 5,
  "en curso": 35,
  "en ejecucion": 70,
  finalizada: 100,
  "fuera de tiempo": 85,
};

const parseDate = (value?: string) => {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const addDays = (date: Date, amount: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

export const getMonthBounds = (monthValue: string) => {
  const [year, month] = monthValue.split("-").map(Number);
  return {
    start: new Date(year, month - 1, 1),
    end: new Date(year, month, 1),
  };
};

export const buildFacilityReportTasks = (
  informs: TravelInform[],
  allowedFacilityIds: Set<string>,
  selectedFacilityId: string,
): FacilityReportTask[] =>
  informs.flatMap((inform) =>
    (inform.informe_instalacion ?? []).flatMap((facility) => {
      if (
        !allowedFacilityIds.has(facility.instalacion_id) ||
        (selectedFacilityId !== "all" &&
          facility.instalacion_id !== selectedFacilityId)
      ) {
        return [];
      }

      return (facility.reportes ?? []).flatMap((report) => {
        const start =
          parseDate(report.fecha_inicio) ??
          parseDate(facility.fecha_inicio) ??
          parseDate(inform.fecha_inicio);
        const rawEnd =
          parseDate(report.fecha_fin) ??
          parseDate(facility.fecha_fin) ??
          parseDate(inform.fecha_fin) ??
          start;

        if (!start || !rawEnd) return [];

        const end = rawEnd <= start ? addDays(start, 1) : addDays(rawEnd, 1);

        return [{
          id: report.id,
          text: report.descripcion || REPORT_STATUS_LABELS[report.estado],
          start,
          end,
          progress: REPORT_STATUS_PROGRESS[report.estado],
          estado: report.estado,
          prioridad: report.prioridad,
          instalacionId: facility.instalacion_id,
          instalacion: facility.instalacion_nombre,
          responsable: `${inform.nombres} ${inform.apellidos}`.trim(),
          report,
        }];
      });
    }),
  );

export const taskOverlapsMonth = (
  task: FacilityReportTask,
  monthStart: Date,
  monthEnd: Date,
) => task.start < monthEnd && task.end > monthStart;

export const getYearOptions = (tasks: FacilityReportTask[], now: Date) => {
  const years = new Set([now.getFullYear()]);
  tasks.forEach((task) => {
    years.add(task.start.getFullYear());
    years.add(task.end.getFullYear());
  });

  return [...years].sort((a, b) => b - a).map(String);
};

export const getMonthOptions = () =>
  Array.from({ length: 12 }, (_, month) => ({
    value: String(month + 1).padStart(2, "0"),
    label: new Intl.DateTimeFormat("es-GT", { month: "long" }).format(
      new Date(2026, month, 1),
    ),
  }));

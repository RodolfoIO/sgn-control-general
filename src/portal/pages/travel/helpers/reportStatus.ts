import type {
  ReportStatus,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";

export type EditableReportStatus = Exclude<
  ReportStatus,
  "fuera de tiempo"
>;

export const EDITABLE_REPORT_STATUSES = [
  "pendiente",
  "en curso",
  "en ejecucion",
  "finalizada",
] as const satisfies readonly EditableReportStatus[];

export const ALL_REPORT_STATUSES = [
  ...EDITABLE_REPORT_STATUSES,
  "fuera de tiempo",
] as const satisfies readonly ReportStatus[];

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

export const REPORT_STATUS_PROGRESS: Record<ReportStatus, number> = {
  pendiente: 5,
  "en curso": 35,
  "en ejecucion": 70,
  finalizada: 100,
  "fuera de tiempo": 85,
};

export const getEffectiveReportStatus = (
  report: Pick<TravelInformReport, "estado" | "estado_actual">,
): ReportStatus => report.estado_actual ?? report.estado;

export const toEditableReportStatus = (
  status: ReportStatus,
): EditableReportStatus | undefined =>
  status === "fuera de tiempo" ? undefined : status;

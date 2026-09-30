import type {
  ReportStatus,
  TravelInform,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import {
  addCalendarDays,
  parseCalendarDate,
  resolveReportDates,
} from "../../helpers/facilityReportDates";
import {
  ALL_REPORT_STATUSES,
  getEffectiveReportStatus,
  REPORT_STATUS_COLORS,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_PROGRESS,
} from "../../helpers/reportStatus";

export { REPORT_STATUS_COLORS, REPORT_STATUS_LABELS };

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
  region: string;
  responsable: string;
  fechaElaboracion: string;
  fechaInicio: string;
  fechaFin: string;
  report: TravelInformReport;
}

export const REPORT_STATUS_OPTIONS: readonly ReportStatus[] =
  ALL_REPORT_STATUSES;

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
  facilityRegions: Map<string, string>,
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
        const effectiveStatus = getEffectiveReportStatus(report);
        const { fechaInicio, fechaFin: resolvedFechaFin } = resolveReportDates(
          report,
          facility,
          inform,
        );
        const fechaFin = resolvedFechaFin ?? fechaInicio;
        const start = parseCalendarDate(fechaInicio);
        const rawEnd = parseCalendarDate(fechaFin) ?? start;

        if (!start || !rawEnd) return [];

        const end =
          rawEnd <= start
            ? addCalendarDays(start, 1)
            : addCalendarDays(rawEnd, 1);

        return [{
          id: report.id,
          text: report.descripcion || REPORT_STATUS_LABELS[effectiveStatus],
          start,
          end,
          progress: REPORT_STATUS_PROGRESS[effectiveStatus],
          estado: effectiveStatus,
          prioridad: report.prioridad,
          instalacionId: facility.instalacion_id,
          instalacion: facility.instalacion_nombre,
          region: facilityRegions.get(facility.instalacion_id) ?? "",
          responsable: `${inform.nombres} ${inform.apellidos}`.trim(),
          fechaElaboracion: inform.fecha_elaboracion,
          fechaInicio,
          fechaFin,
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

import type { Facility } from "@/interfaces/facilities.response";
import type {
  TravelInform,
  TravelInformFacility,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import {
  addCalendarDays,
  getPeriodBounds,
  parseCalendarDate,
  resolveReportDates,
  startOfLocalDay,
} from "../../helpers/facilityReportDates";

export const ALL_MONTHS = "all";

export interface FacilityReportSummary {
  facilityId: string;
  facilityName: string;
  region: string;
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

export interface RegionalReportSummary {
  region: string;
  facilities: FacilityReportSummary[];
}

const getInterval = (
  report: TravelInformReport,
  facility: TravelInformFacility,
  inform: TravelInform,
) => {
  const { fechaInicio, fechaFin } = resolveReportDates(report, facility, inform);
  const start = parseCalendarDate(fechaInicio);
  if (!start) return null;

  const resolvedEnd = parseCalendarDate(fechaFin) ?? start;
  const inclusiveEnd = resolvedEnd < start ? start : resolvedEnd;

  return { start, end: addCalendarDays(inclusiveEnd, 1), fechaFin };
};

const isInPeriod = (
  report: TravelInformReport,
  facility: TravelInformFacility,
  inform: TravelInform,
  year: string,
  month: string,
) => {
  const interval = getInterval(report, facility, inform);
  if (!interval) return false;

  const period = getPeriodBounds(year, month);
  return interval.start < period.end && interval.end > period.start;
};

const getReportCategory = (
  report: TravelInformReport,
  facility: TravelInformFacility,
  inform: TravelInform,
  today: Date,
) => {
  if (report.estado === "finalizada") return "completed" as const;

  const { fechaFin } = resolveReportDates(report, facility, inform);
  const endDate = parseCalendarDate(fechaFin);
  if (endDate && endDate < startOfLocalDay(today)) return "overdue" as const;

  return "inProgress" as const;
};

export const buildFacilityReportSummaries = (
  facilities: Facility[],
  informs: TravelInform[],
  year: string,
  month: string,
  today = new Date(),
): FacilityReportSummary[] => {
  const summaries = new Map(
    facilities.map((facility) => [
      facility.id,
      {
        facilityId: facility.id,
        facilityName: facility.nombre_instalacion,
        region: facility.region || "Sin región",
        total: 0,
        completed: 0,
        inProgress: 0,
        overdue: 0,
      },
    ]),
  );

  informs
    .filter((inform) => inform.es_confirmado)
    .forEach((inform) => {
      (inform.informe_instalacion ?? []).forEach((facility) => {
        const summary = summaries.get(facility.instalacion_id);
        if (!summary) return;

        (facility.reportes ?? []).forEach((report) => {
          if (!isInPeriod(report, facility, inform, year, month)) return;

          summary.total += 1;
          summary[getReportCategory(report, facility, inform, today)] += 1;
        });
      });
    });

  return [...summaries.values()].sort(
    (a, b) =>
      a.region.localeCompare(b.region, "es") ||
      a.facilityName.localeCompare(b.facilityName, "es"),
  );
};

export const groupSummariesByRegion = (
  summaries: FacilityReportSummary[],
): RegionalReportSummary[] => {
  const grouped = new Map<string, FacilityReportSummary[]>();

  summaries.forEach((summary) => {
    const facilities = grouped.get(summary.region) ?? [];
    facilities.push(summary);
    grouped.set(summary.region, facilities);
  });

  return [...grouped.entries()]
    .sort(([first], [second]) => first.localeCompare(second, "es"))
    .map(([region, facilities]) => ({ region, facilities }));
};

export const getSummaryYearOptions = (
  informs: TravelInform[],
  now = new Date(),
) => {
  const years = new Set([now.getFullYear()]);

  informs.forEach((inform) => {
    (inform.informe_instalacion ?? []).forEach((facility) => {
      (facility.reportes ?? []).forEach((report) => {
        const interval = getInterval(report, facility, inform);
        if (!interval) return;

        years.add(interval.start.getFullYear());
        years.add(interval.end.getFullYear());
      });
    });
  });

  return [...years].sort((first, second) => second - first).map(String);
};

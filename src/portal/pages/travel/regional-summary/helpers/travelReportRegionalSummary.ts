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
} from "../../helpers/facilityReportDates";
import { getEffectiveReportStatus } from "../../helpers/reportStatus";

export const ALL_MONTHS = "all";
export const ALL_YEARS = "all";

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

  if (year === ALL_YEARS) {
    if (month === ALL_MONTHS) return true;

    const firstMonth = interval.start.getFullYear() * 12 + interval.start.getMonth();
    const lastDate = addCalendarDays(interval.end, -1);
    const lastMonth = lastDate.getFullYear() * 12 + lastDate.getMonth();
    const selectedMonth = Number(month) - 1;
    const firstYear = interval.start.getFullYear();
    const firstCandidate = firstYear * 12 + selectedMonth;
    const nextCandidate = (firstYear + 1) * 12 + selectedMonth;

    return (
      (firstCandidate >= firstMonth && firstCandidate <= lastMonth) ||
      (nextCandidate >= firstMonth && nextCandidate <= lastMonth)
    );
  }

  const period = getPeriodBounds(year, month);
  return interval.start < period.end && interval.end > period.start;
};

const getReportCategory = (
  report: TravelInformReport,
) => {
  const status = getEffectiveReportStatus(report);
  if (status === "finalizada") return "completed" as const;
  if (status === "fuera de tiempo") return "overdue" as const;

  return "inProgress" as const;
};

export const buildFacilityReportSummaries = (
  facilities: Facility[],
  informs: TravelInform[],
  year: string,
  month: string,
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
          summary[getReportCategory(report)] += 1;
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

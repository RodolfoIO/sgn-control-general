import type {
  TravelInform,
  TravelInformFacility,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";

export const parseCalendarDate = (value?: string) => {
  if (!value) return null;

  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
};

export const addCalendarDays = (date: Date, amount: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

export const startOfLocalDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const resolveReportDates = (
  report: TravelInformReport,
  facility: TravelInformFacility,
  inform: TravelInform,
) => ({
  fechaInicio:
    report.fecha_inicio ?? facility.fecha_inicio ?? inform.fecha_inicio,
  fechaFin: report.fecha_fin ?? facility.fecha_fin ?? inform.fecha_fin,
});

export const getPeriodBounds = (yearValue: string, monthValue: string) => {
  const year = Number(yearValue);
  const month = Number(monthValue);

  if (monthValue === "all" || !month) {
    return {
      start: new Date(year, 0, 1),
      end: new Date(year + 1, 0, 1),
    };
  }

  return {
    start: new Date(year, month - 1, 1),
    end: new Date(year, month, 1),
  };
};

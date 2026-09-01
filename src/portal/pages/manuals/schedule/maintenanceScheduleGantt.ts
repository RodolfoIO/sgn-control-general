import type { ActivityData } from "@/interfaces/manualActivities.interface";

export const MAINTENANCE_STATUS_OPTIONS = [
  "Programada",
  "En ejecución",
  "Finalizado",
  "Vencida",
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUS_OPTIONS)[number];

export interface MaintenanceTask {
  id: string;
  text: string;
  start: Date;
  end: Date;
  progress: number;
  estado: MaintenanceStatus;
  instalacionId: string;
  instalacion: string;
  region: string;
  activity: ActivityData;
}

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  Programada: "Programada",
  "En ejecución": "En ejecución",
  Finalizado: "Finalizado",
  Vencida: "Vencida",
};

export const MAINTENANCE_STATUS_COLORS: Record<MaintenanceStatus, string> = {
  Programada: "#94a3b8",
  "En ejecución": "#f59e0b",
  Finalizado: "#22c55e",
  Vencida: "#dc2626",
};

const STATUS_PROGRESS: Record<MaintenanceStatus, number> = {
  Programada: 5,
  "En ejecución": 60,
  Finalizado: 100,
  Vencida: 15,
};

const parseDate = (value?: string | Date) => {
  if (!value) return null;

  const text = value instanceof Date ? value.toISOString() : String(value);
  const [year, month, day] = text.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
};

const addDays = (date: Date, amount: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

const getStatus = (
  activity: ActivityData,
  start: Date,
  end: Date,
): MaintenanceStatus => {
  if (activity.estado === "Finalizado") return "Finalizado";

  const today = new Date();
  const todayAtMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  if (todayAtMidnight < start) return "Programada";
  if (todayAtMidnight >= end) return "Vencida";
  return "En ejecución";
};

export const buildMaintenanceTasks = (
  activities: ActivityData[],
  allowedFacilityIds: Set<string>,
  facilitiesById: Map<string, { nombre: string; region: string }>,
): MaintenanceTask[] =>
  activities.flatMap((activity) => {
    const facilityId = activity.supabase_instalacion_id;
    if (!allowedFacilityIds.has(facilityId)) return [];

    const facility = facilitiesById.get(facilityId);
    if (!facility) return [];

    const isReprogrammed = activity.estado === "Reprogramado";
    const start = parseDate(
      isReprogrammed ? activity.fecha_reprogramacion : activity.fecha_inicio,
    );
    const originalEnd = parseDate(activity.fecha_fin) ?? start;
    if (!start || !originalEnd) return [];

    const end = isReprogrammed ? addDays(start, 1) : addDays(originalEnd, 1);

    return [{
      id: activity.id,
      text: activity.accion_especifica || `${activity.area} - ${activity.accion}`,
      start,
      end: end <= start ? addDays(start, 1) : end,
      progress: STATUS_PROGRESS[getStatus(activity, start, end)],
      estado: getStatus(activity, start, end),
      instalacionId: facilityId,
      instalacion: facility.nombre,
      region: facility.region,
      activity,
    }];
  });

export const getMonthBounds = (monthValue: string) => {
  const [year, month] = monthValue.split("-").map(Number);
  return {
    start: new Date(year, month - 1, 1),
    end: new Date(year, month, 1),
  };
};

export const taskOverlapsMonth = (
  task: MaintenanceTask,
  monthStart: Date,
  monthEnd: Date,
) => task.start < monthEnd && task.end > monthStart;

export const getYearOptions = (tasks: MaintenanceTask[], now: Date) => {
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

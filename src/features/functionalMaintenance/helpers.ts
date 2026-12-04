import type {
  MaintenanceEligibleArea,
  MaintenanceHistoryOperation,
  MaintenanceProgramacion,
  MaintenanceStatus,
} from "@/interfaces/functionalMaintenance.interface";
import { textToCompare } from "@/lib/handleString";

export const ALL_FILTER_VALUE = "all";

export const MAINTENANCE_STATUS_OPTIONS: MaintenanceStatus[] = [
  "programada",
  "en_ejecucion",
  "fuera_de_tiempo",
  "finalizada",
];

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  programada: "Programada",
  en_ejecucion: "En tiempo de ejecución",
  fuera_de_tiempo: "Fuera de tiempo",
  finalizada: "Finalizada",
};

export const MAINTENANCE_STATUS_COLORS: Record<MaintenanceStatus, string> = {
  programada: "#64748b",
  en_ejecucion: "#f59e0b",
  fuera_de_tiempo: "#dc2626",
  finalizada: "#16a34a",
};

export const MAINTENANCE_HISTORY_LABELS: Record<MaintenanceHistoryOperation, string> = {
  crear: "Creación",
  editar: "Edición",
  reasignar: "Reasignación",
  finalizar: "Finalización",
};

export interface EligibleAreaNode extends MaintenanceEligibleArea {
  children: EligibleAreaNode[];
  total_elementos: number;
  total_unidades: number;
}

export type AreaCheckState = "checked" | "unchecked" | "indeterminate";

export const buildEligibleAreaTree = (
  areas: MaintenanceEligibleArea[],
): EligibleAreaNode[] => {
  const nodes = new Map<string, EligibleAreaNode>();

  areas.forEach((area) => {
    nodes.set(area.id, {
      ...area,
      children: [],
      total_elementos: area.elementos_coincidentes,
      total_unidades: area.unidades_coincidentes,
    });
  });

  const roots: EligibleAreaNode[] = [];

  areas.forEach((area) => {
    const node = nodes.get(area.id);
    if (!node) return;

    const parent = area.area_padre_id ? nodes.get(area.area_padre_id) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const sortNodes = (list: EligibleAreaNode[]) => {
    list.sort((left, right) =>
      left.ruta.localeCompare(right.ruta, "es", { sensitivity: "base" }),
    );
    list.forEach((node) => sortNodes(node.children));
  };

  const aggregate = (node: EligibleAreaNode): void => {
    node.children.forEach(aggregate);
    if (node.children.length > 0) {
      node.total_elementos = node.children.reduce(
        (sum, child) => sum + child.total_elementos,
        0,
      );
      node.total_unidades = node.children.reduce(
        (sum, child) => sum + child.total_unidades,
        0,
      );
    }
  };

  sortNodes(roots);
  roots.forEach(aggregate);

  return roots;
};

export const getNodeAreaIds = (node: EligibleAreaNode): string[] => {
  const ids: string[] = node.seleccionable ? [node.id] : [];
  node.children.forEach((child) => ids.push(...getNodeAreaIds(child)));
  return ids;
};

export const getAreaSelectionState = (
  node: EligibleAreaNode,
  selected: Set<string>,
): AreaCheckState => {
  const ids = getNodeAreaIds(node);
  if (ids.length === 0) return "unchecked";

  const count = ids.filter((id) => selected.has(id)).length;
  if (count === 0) return "unchecked";
  if (count === ids.length) return "checked";
  return "indeterminate";
};

export const toggleAreaSelection = (
  node: EligibleAreaNode,
  selected: Set<string>,
  checked: boolean,
): Set<string> => {
  const next = new Set(selected);
  getNodeAreaIds(node).forEach((id) => {
    if (checked) next.add(id);
    else next.delete(id);
  });
  return next;
};

export interface MaintenanceProgrammingFilterState {
  status: MaintenanceStatus | typeof ALL_FILTER_VALUE;
  responsableId: string;
  trabajoId: string;
  search: string;
}

export const EMPTY_PROGRAMMING_FILTERS: MaintenanceProgrammingFilterState = {
  status: ALL_FILTER_VALUE,
  responsableId: ALL_FILTER_VALUE,
  trabajoId: ALL_FILTER_VALUE,
  search: "",
};

export const filterMaintenanceProgramaciones = (
  items: MaintenanceProgramacion[],
  filters: MaintenanceProgrammingFilterState,
): MaintenanceProgramacion[] => {
  const search = textToCompare(filters.search);

  return items.filter((item) => {
    if (filters.status !== ALL_FILTER_VALUE && item.estado !== filters.status) {
      return false;
    }
    if (
      filters.responsableId !== ALL_FILTER_VALUE &&
      item.responsable_id !== filters.responsableId
    ) {
      return false;
    }
    if (
      filters.trabajoId !== ALL_FILTER_VALUE &&
      item.trabajo_id !== filters.trabajoId
    ) {
      return false;
    }
    if (!search) return true;

    const haystack = textToCompare(
      [
        item.trabajo_nombre,
        item.responsable_nombre,
        item.observaciones ?? "",
        item.tipo_elemento_nombre,
        ...item.areas.map((area) => area.ruta),
      ].join(" "),
    );

    return haystack.includes(search);
  });
};

export interface MaintenanceMetrics {
  total: number;
  programadas: number;
  enEjecucion: number;
  fueraDeTiempo: number;
  finalizadas: number;
}

export const buildMaintenanceMetrics = (
  items: MaintenanceProgramacion[],
): MaintenanceMetrics => ({
  total: items.length,
  programadas: items.filter((item) => item.estado === "programada").length,
  enEjecucion: items.filter((item) => item.estado === "en_ejecucion").length,
  fueraDeTiempo: items.filter((item) => item.estado === "fuera_de_tiempo").length,
  finalizadas: items.filter((item) => item.estado === "finalizada").length,
});

export const parseDateOnly = (value?: string | null): Date | null => {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const pad = (value: number) => String(value).padStart(2, "0");

export const toIsoDateOnly = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const formatDateOnly = (value?: string | null) => {
  const date = parseDateOnly(value);
  if (!date) return "Sin fecha";

  return new Intl.DateTimeFormat("es-GT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";

  return new Intl.DateTimeFormat("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const getMonthBounds = (year: number, monthIndex: number) => {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 1);

  return {
    start,
    end,
    startIso: toIsoDateOnly(start),
    endExclusiveIso: toIsoDateOnly(end),
  };
};

export const getMonthLabel = (year: number, monthIndex: number) =>
  new Intl.DateTimeFormat("es-GT", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));

export const getMonthOptions = () =>
  Array.from({ length: 12 }, (_, month) => ({
    value: String(month),
    label: new Intl.DateTimeFormat("es-GT", { month: "long" }).format(
      new Date(2026, month, 1),
    ),
  }));

export const getYearOptions = (now = new Date()) => {
  const current = now.getFullYear();
  return Array.from({ length: 7 }, (_, index) => current - 3 + index).reverse();
};

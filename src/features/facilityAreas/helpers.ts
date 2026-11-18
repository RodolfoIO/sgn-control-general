import type {
  AreaInstallationOption,
  FacilityArea,
  FacilityAreaRegionSummary,
  FacilityAreaSummaryRow,
  FacilityAreaSummarySource,
} from "@/interfaces/facilityAreas.interface";
import { textToCompare } from "@/lib/handleString";

export interface AreaTreeNode extends FacilityArea {
  hijos: AreaTreeNode[];
}

export type FacilityAreaPresenceFilter =
  | "all"
  | "with-active"
  | "without-active"
  | "with-inactive";

export type FacilityAreaInstallationStatusFilter =
  | "all"
  | "active"
  | "inactive";

export interface BuildFacilityAreaSummaryOptions {
  search?: string;
  region?: string;
  installationStatus?: FacilityAreaInstallationStatusFilter;
  areaPresence?: FacilityAreaPresenceFilter;
}

interface FacilityAreaSummaryAccumulator {
  row: FacilityAreaSummaryRow;
  tipoAreaIds: Set<string>;
  deporteIds: Set<number>;
}

interface RegionSummaryAccumulator {
  region: string;
  total_areas: number;
  areas_activas: number;
  areas_principales: number;
  subareas: number;
  filas: FacilityAreaSummaryRow[];
  tipoAreaIds: Set<string>;
  deporteIds: Set<number>;
}

const normalizeRegion = (region: string | null) =>
  region?.trim() || "Sin región";

export const buildFacilityAreaSummary = (
  installations: AreaInstallationOption[],
  areas: FacilityAreaSummarySource[],
  options: BuildFacilityAreaSummaryOptions = {},
): FacilityAreaRegionSummary[] => {
  const searchTerms = textToCompare(options.search).split(/\s+/).filter(Boolean);
  const selectedRegion = options.region ?? "all";
  const installationStatus = options.installationStatus ?? "all";
  const areaPresence = options.areaPresence ?? "all";
  const areasByInstallation = new Map<string, FacilityAreaSummarySource[]>();

  areas.forEach((area) => {
    const installationAreas = areasByInstallation.get(area.instalacion_id) ?? [];
    installationAreas.push(area);
    areasByInstallation.set(area.instalacion_id, installationAreas);
  });

  const rows = installations.reduce<FacilityAreaSummaryAccumulator[]>(
    (result, installation) => {
      const region = normalizeRegion(installation.region);
      const normalizedName = textToCompare(installation.nombre);
      const matchesSearch =
        searchTerms.length === 0 ||
        searchTerms.every((term) => normalizedName.includes(term));

      if (!matchesSearch) return result;
      if (selectedRegion !== "all" && region !== selectedRegion) return result;
      if (installationStatus === "active" && !installation.es_activo) return result;
      if (installationStatus === "inactive" && installation.es_activo) return result;

      const installationAreas =
        areasByInstallation.get(installation.id) ?? [];
      const tipoAreaIds = new Set<string>();
      const deporteIds = new Set<number>();
      let areasActivas = 0;
      let areasPrincipales = 0;
      let subareas = 0;

      installationAreas.forEach((area) => {
        if (area.es_activo) areasActivas += 1;
        if (area.area_padre_id) subareas += 1;
        else areasPrincipales += 1;

        tipoAreaIds.add(area.tipo_area_id);
        area.deporte_ids.forEach((sportId) => deporteIds.add(sportId));
      });

      const totalAreas = installationAreas.length;
      const inactiveAreas = totalAreas - areasActivas;
      const matchesAreaPresence =
        areaPresence === "all" ||
        (areaPresence === "with-active" && areasActivas > 0) ||
        (areaPresence === "without-active" && areasActivas === 0) ||
        (areaPresence === "with-inactive" && inactiveAreas > 0);

      if (!matchesAreaPresence) return result;

      result.push({
        row: {
          instalacion_id: installation.id,
          instalacion_nombre: installation.nombre,
          instalacion_es_activo: installation.es_activo,
          region: installation.region,
          total_areas: totalAreas,
          areas_activas: areasActivas,
          areas_principales: areasPrincipales,
          subareas,
          tipos_area_distintos: tipoAreaIds.size,
          deportes_distintos: deporteIds.size,
        },
        tipoAreaIds,
        deporteIds,
      });

      return result;
    },
    [],
  );

  const regions = new Map<string, RegionSummaryAccumulator>();
  rows.forEach(({ row, tipoAreaIds, deporteIds }) => {
    const regionName = normalizeRegion(row.region);
    const region = regions.get(regionName) ?? {
      region: regionName,
      total_areas: 0,
      areas_activas: 0,
      areas_principales: 0,
      subareas: 0,
      filas: [],
      tipoAreaIds: new Set<string>(),
      deporteIds: new Set<number>(),
    };

    region.total_areas += row.total_areas;
    region.areas_activas += row.areas_activas;
    region.areas_principales += row.areas_principales;
    region.subareas += row.subareas;
    region.filas.push(row);
    tipoAreaIds.forEach((id) => region.tipoAreaIds.add(id));
    deporteIds.forEach((id) => region.deporteIds.add(id));
    regions.set(regionName, region);
  });

  return [...regions.values()]
    .sort((left, right) => {
      if (left.region === "Sin región") return 1;
      if (right.region === "Sin región") return -1;
      return left.region.localeCompare(right.region, "es", {
        sensitivity: "base",
      });
    })
    .map((group) => ({
      region: group.region,
      instalaciones: group.filas.length,
      total_areas: group.total_areas,
      areas_activas: group.areas_activas,
      areas_principales: group.areas_principales,
      subareas: group.subareas,
      tipos_area_distintos: group.tipoAreaIds.size,
      deportes_distintos: group.deporteIds.size,
      filas: group.filas.sort((left, right) => {
        if (left.instalacion_es_activo !== right.instalacion_es_activo) {
          return left.instalacion_es_activo ? -1 : 1;
        }
        return left.instalacion_nombre.localeCompare(
          right.instalacion_nombre,
          "es",
          { sensitivity: "base" },
        );
      }),
    }));
};

export const buildAreaTree = (areas: FacilityArea[]): AreaTreeNode[] => {
  const nodes = new Map<string, AreaTreeNode>();
  areas.forEach((area) => nodes.set(area.id, { ...area, hijos: [] }));

  const roots: AreaTreeNode[] = [];
  nodes.forEach((node) => {
    const parent = node.area_padre_id ? nodes.get(node.area_padre_id) : undefined;
    if (parent) parent.hijos.push(node);
    else roots.push(node);
  });

  const sortNodes = (nodesToSort: AreaTreeNode[]) => {
    nodesToSort.sort((left, right) => left.nombre.localeCompare(right.nombre, "es"));
    nodesToSort.forEach((node) => sortNodes(node.hijos));
  };
  sortNodes(roots);

  return roots;
};

export const getDescendantIds = (areas: FacilityArea[], areaId: string) => {
  const result = new Set<string>();
  const visit = (parentId: string) => {
    areas
      .filter((area) => area.area_padre_id === parentId)
      .forEach((area) => {
        result.add(area.id);
        visit(area.id);
      });
  };
  visit(areaId);
  return result;
};

export const getAncestorIds = (areas: FacilityArea[], areaId: string) => {
  const byId = new Map(areas.map((area) => [area.id, area]));
  const result: string[] = [];
  let current = byId.get(areaId);

  while (current?.area_padre_id) {
    result.unshift(current.area_padre_id);
    current = byId.get(current.area_padre_id);
  }

  return result;
};

export const getAreaPath = (areas: FacilityArea[], areaId: string) => {
  const byId = new Map(areas.map((area) => [area.id, area]));
  const area = byId.get(areaId);
  if (!area) return [];

  return [...getAncestorIds(areas, areaId), areaId]
    .map((id) => byId.get(id))
    .filter((item): item is FacilityArea => Boolean(item));
};

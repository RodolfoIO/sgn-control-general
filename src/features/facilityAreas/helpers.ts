import type { FacilityArea } from "@/interfaces/facilityAreas.interface";

export interface AreaTreeNode extends FacilityArea {
  hijos: AreaTreeNode[];
}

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

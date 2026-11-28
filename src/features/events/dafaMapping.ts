import type { DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import type { EventEntityType, Sport } from "@/interfaces/events/authorizedEvent.interface";
import type { Facility } from "@/interfaces/facilities.response";

const normalize = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\p{L}\p{N}]+/gu, " ")
  .toLocaleLowerCase("es-GT")
  .trim();

export const getDafaEntityType = (request: DafaRequest, entities: EventEntityType[]) => {
  const entityName = request.FADN === "Comité Paralímpico Guatemalteco"
    ? "Comité"
    : request.FADN.startsWith("Asociación") ? "Asociación" : "Federación";
  return entities.find((entity) => normalize(entity.nombre) === normalize(entityName)) ?? null;
};

export const getDafaSport = (request: DafaRequest, sports: Sport[]) => {
  if (request.FADN === "Comité Paralímpico Guatemalteco") return null;
  const sportName = request.FADN
    .replace(/^Federación Deportiva Nacional de /, "")
    .replace(/^Asociación Deportiva Nacional de /, "");
  const aliases: Record<string, string> = { Pentatlón: "Pentatlón Moderno" };
  const catalogName = aliases[sportName] ?? sportName;
  return sports.find((sport) => normalize(sport.nombre) === normalize(catalogName)) ?? null;
};

export const resolveDafaFacility = (
  request: DafaRequest,
  facilities: Facility[],
  externalNames: Array<{ instalacion_id: string; nombre_dafa: string }>,
  assignedFacilityId?: string,
): { facility: Facility | null; ambiguous: boolean } => {
  const requestedName = normalize(request["Instalacion solicitada"] ?? "");
  if (!requestedName) return { facility: null, ambiguous: false };

  const facilityById = new Map(facilities.map((facility) => [facility.id, facility]));
  const aliasIds = new Set(externalNames
    .filter((externalName) => normalize(externalName.nombre_dafa) === requestedName && facilityById.has(externalName.instalacion_id))
    .map((externalName) => externalName.instalacion_id));
  if (aliasIds.size === 1) return { facility: facilityById.get([...aliasIds][0]) ?? null, ambiguous: false };
  if (aliasIds.size > 1) return { facility: null, ambiguous: true };

  if (assignedFacilityId) {
    const assigned = facilityById.get(assignedFacilityId);
    if (assigned) return { facility: assigned, ambiguous: false };
  }

  const officialMatches = facilities.filter((facility) => normalize(facility.nombre_instalacion) === requestedName);
  if (officialMatches.length === 1) return { facility: officialMatches[0], ambiguous: false };
  return { facility: null, ambiguous: officialMatches.length > 1 };
};

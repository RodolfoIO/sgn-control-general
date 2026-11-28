import type { Facility } from "@/interfaces/facilities.response";
import type { AuthUser } from "@/store/auth.store";

export const normalizeFacilityName = (value?: string | null) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const isPalacioDeLosDeportesName = (value?: string | null) =>
  normalizeFacilityName(value) === "palacio de los deportes";

export const isPalacioDeLosDeportes = (facility: Facility) =>
  isPalacioDeLosDeportesName(facility.nombre_instalacion);

export const isInventoryFacilitySelectable = (facility: Facility) =>
  facility.es_activo || isPalacioDeLosDeportes(facility);

export const getInventoryFacilitiesInScope = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return [];

  const assignedFacility = facilities.find(
    (facility) =>
      facility.id === user.instalacion ||
      normalizeFacilityName(facility.nombre_instalacion) ===
        normalizeFacilityName(user.instalacion),
  );
  const isGlobal =
    normalizeFacilityName(user.rol) === "heroe" ||
    (assignedFacility ? isPalacioDeLosDeportes(assignedFacility) : false) ||
    isPalacioDeLosDeportesName(user.instalacion);

  if (isGlobal) return facilities;
  if (!assignedFacility) return [];
  if (user.es_regional) {
    return facilities.filter(
      (facility) =>
        facility.region === assignedFacility.region ||
        isPalacioDeLosDeportes(facility),
    );
  }
  return facilities.filter(
    (facility) =>
      facility.id === assignedFacility.id || isPalacioDeLosDeportes(facility),
  );
};

export const getSelectableInventoryFacilities = (
  facilities: Facility[],
  user: AuthUser | null,
) =>
  getInventoryFacilitiesInScope(facilities, user).filter(
    isInventoryFacilitySelectable,
  );

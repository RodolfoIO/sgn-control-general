import type { Facility } from "@/interfaces/facilities.response";
import type { AuthUser } from "@/store/auth.store";

const normalize = (value?: string) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const isPalacioDeLosDeportes = (facility: Facility) =>
  normalize(facility.nombre_instalacion) === "palacio de los deportes";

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
      normalize(facility.nombre_instalacion) === normalize(user.instalacion),
  );
  const isGlobal =
    normalize(user.rol) === "heroe" ||
    (assignedFacility ? isPalacioDeLosDeportes(assignedFacility) : false) ||
    normalize(user.instalacion) === "palacio de los deportes";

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

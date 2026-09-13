import type { Facility } from "@/interfaces/facilities.response";
import type { AuthUser } from "@/store/auth.store";

const normalize = (value?: string) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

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
    normalize(assignedFacility?.nombre_instalacion) === "palacio de los deportes" ||
    normalize(user.instalacion) === "palacio de los deportes";

  if (isGlobal) return facilities;
  if (!assignedFacility) return [];
  if (user.es_regional) {
    return facilities.filter(
      (facility) => facility.region === assignedFacility.region,
    );
  }
  return [assignedFacility];
};

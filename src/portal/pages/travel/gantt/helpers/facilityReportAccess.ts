import type { Facility } from "@/interfaces/facilities.response";
import type { AuthUser } from "@/store/auth.store";

const normalize = (value?: string | null) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const isCentralOfficeRegion = (value?: string | null) =>
  normalize(value) === "oficinas centrales";

const findAssignedFacility = (facilities: Facility[], user: AuthUser) =>
  facilities.find(
    (facility) =>
      facility.id === user.instalacion ||
      normalize(facility.nombre_instalacion) === normalize(user.instalacion),
  );

export const belongsToCentralOfficeRegion = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return false;
  const assignedFacility = findAssignedFacility(facilities, user);
  return (
    isCentralOfficeRegion(user.region) ||
    isCentralOfficeRegion(assignedFacility?.region)
  );
};

export const isGlobalScopeUser = (facilities: Facility[], user: AuthUser | null) => {
  if (!user) return false;
  const role = normalize(user.rol);
  return role === "heroe" || belongsToCentralOfficeRegion(facilities, user);
};

const isSamePerson = (facility: Facility, user: AuthUser) => {
  const registeredName = normalize(facility.administrador);
  const fullName = normalize(`${user.nombres} ${user.apellidos}`);
  const inverseFullName = normalize(`${user.apellidos} ${user.nombres}`);
  return registeredName === fullName || registeredName === inverseFullName;
};

const isDirectlyAssigned = (facility: Facility, user: AuthUser) =>
  facility.director_colaborador_id === user.colaborador_id ||
  facility.id === user.instalacion ||
  normalize(facility.nombre_instalacion) === normalize(user.instalacion) ||
  isSamePerson(facility, user);

/**
 * UI-only scope helper. Backend (acceso_privado.instalacion_en_alcance / RLS / RPCs)
 * is the source of truth. Keep aligned with canonical rules:
 * - Oficinas centrales or heroe => all active facilities
 * - es_regional => facilities in the user's region
 * - otherwise => directly assigned facilities (best-effort; admin/jefe-inmediato
 *   cases are enforced by backend and may not be fully representable here)
 */
export const getFacilitiesAvailableToUser = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return [];
  if (isGlobalScopeUser(facilities, user)) return facilities;

  const role = normalize(user.rol);
  const directlyAssigned = facilities.filter((facility) =>
    isDirectlyAssigned(facility, user),
  );

  if (user.es_regional || role.includes("director regional")) {
    const assignedRegions = new Set(
      [user.region, ...directlyAssigned.map((facility) => facility.region)].filter(
        (region): region is string => Boolean(region),
      ),
    );
    return facilities.filter((facility) => assignedRegions.has(facility.region));
  }

  return directlyAssigned;
};

export const getScheduledWorkFacilities = (
  facilities: Facility[],
  user: AuthUser | null,
) => getFacilitiesAvailableToUser(facilities, user);

export const canViewTravelRegionalSummary = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return false;
  const role = normalize(user.rol);
  return (
    role === "heroe" ||
    belongsToCentralOfficeRegion(facilities, user) ||
    user.es_regional ||
    role.includes("director regional")
  );
};

// Legacy export kept for compatibility with existing imports; now aligned to OC/global rule.
export const belongsToPalacioDeLosDeportes = (
  facilities: Facility[],
  user: AuthUser | null,
) => isGlobalScopeUser(facilities, user);

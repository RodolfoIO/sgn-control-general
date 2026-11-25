import type { Facility } from "@/interfaces/facilities.response";
import type { AuthUser } from "@/store/auth.store";

const normalize = (value?: string | null) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const canViewTravelRegionalSummary = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return false;

  const role = normalize(user.rol);
  return (
    role === "heroe" ||
    role.includes("director") ||
    belongsToPalacioDeLosDeportes(facilities, user)
  );
};

const isSamePerson = (facility: Facility, user: AuthUser) => {
  const registeredName = normalize(facility.administrador);
  const fullName = normalize(`${user.nombres} ${user.apellidos}`);
  const inverseFullName = normalize(`${user.apellidos} ${user.nombres}`);

  return registeredName === fullName || registeredName === inverseFullName;
};

const isCentralOfficeRegion = (value?: string | null) =>
  normalize(value) === "oficinas centrales";

const isDirectlyAssigned = (facility: Facility, user: AuthUser) =>
  facility.director_colaborador_id === user.colaborador_id ||
  facility.id === user.instalacion ||
  normalize(facility.nombre_instalacion) === normalize(user.instalacion) ||
  isSamePerson(facility, user);

export const belongsToPalacioDeLosDeportes = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return false;

  const assignedFacility = facilities.find(
    (facility) =>
      facility.id === user.instalacion ||
      normalize(facility.nombre_instalacion) === normalize(user.instalacion),
  );

  return (
    normalize(user.instalacion) === "palacio de los deportes" ||
    normalize(assignedFacility?.nombre_instalacion) ===
      "palacio de los deportes"
  );
};

export const belongsToCentralOfficeRegion = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return false;

  const assignedFacility = facilities.find(
    (facility) =>
      facility.id === user.instalacion ||
      normalize(facility.nombre_instalacion) === normalize(user.instalacion),
  );

  return isCentralOfficeRegion(user.region) ||
    isCentralOfficeRegion(assignedFacility?.region);
};

export const getFacilitiesAvailableToUser = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return [];

  const role = normalize(user.rol);

  if (
    role.includes("coordinador") ||
    role === "heroe" ||
    belongsToPalacioDeLosDeportes(facilities, user)
  ) {
    return facilities;
  }

  const directlyAssigned = facilities.filter((facility) =>
    isDirectlyAssigned(facility, user),
  );

  if (user.es_regional || role.includes("director regional")) {
    const assignedRegions = new Set(
      directlyAssigned.map((facility) => facility.region).filter(Boolean),
    );

    return facilities.filter(
      (facility) =>
        directlyAssigned.some((assigned) => assigned.id === facility.id) ||
        assignedRegions.has(facility.region),
    );
  }

  return directlyAssigned;
};

export const getScheduledWorkFacilities = (
  facilities: Facility[],
  user: AuthUser | null,
) => {
  if (!user) return [];

  if (
    belongsToCentralOfficeRegion(facilities, user) ||
    belongsToPalacioDeLosDeportes(facilities, user)
  ) {
    return facilities;
  }

  return getFacilitiesAvailableToUser(facilities, user);
};

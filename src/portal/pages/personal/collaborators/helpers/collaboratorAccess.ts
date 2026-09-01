import type { Facility } from "@/interfaces/facilities.response";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import type { AuthUser } from "@/store/auth.store";
import { belongsToPalacioDeLosDeportes } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

const normalize = (value?: string) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const canUserViewRegionalCollaborator = (
  collaborator: Pick<Collaborator, "es_regional">,
  user: AuthUser | null,
  facilities: Facility[],
) => {
  if (!user) return false;
  if (!collaborator.es_regional) return true;

  const role = normalize(user.rol);
  return (
    role.includes("director") || belongsToPalacioDeLosDeportes(facilities, user)
  );
};

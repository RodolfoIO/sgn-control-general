import { DEPARTAMENTOS_INFRAESTRUCTURA } from "../tickets/constants/subgerencias";

export const obtenerSubgerencia = (departamento: string) => {
  const dep = (departamento || "").trim().toLowerCase();

  if (DEPARTAMENTOS_INFRAESTRUCTURA.has(dep)) {
    return "Subgerencia General de Infraestructura";
  }

  return "Subgerencia de Gestión Nacional";
};
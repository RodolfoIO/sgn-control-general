import { handleDate } from "@/lib/handleDate";
import type { PlazaDisponibleFecha } from "@/interfaces/personal/jobPositionEmpoyee";

const getOccupantName = (plaza: PlazaDisponibleFecha) =>
  [plaza.ocupante_nombres, plaza.ocupante_apellidos]
    .filter(Boolean)
    .join(" ")
    .trim();

// Etiqueta de la opción de plaza en el diálogo de asignación. Las plazas
// ocupadas se muestran (deshabilitadas) para que el usuario entienda por qué no
// puede elegirlas, en lugar de ocultarlas.
export const getPlazaOptionLabel = (plaza: PlazaDisponibleFecha) => {
  if (!plaza.disponible) {
    const ocupante = getOccupantName(plaza);

    return ocupante
      ? `${plaza.puesto} · ocupada por ${ocupante}`
      : `${plaza.puesto} · ocupada`;
  }

  return plaza.proxima_fecha_inicio
    ? `${plaza.puesto} · próxima ocupación ${handleDate(plaza.proxima_fecha_inicio)}`
    : plaza.puesto;
};

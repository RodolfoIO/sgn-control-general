import type { ViaticosResponse } from "@/interfaces/viatico.response";
import type { Viatico } from "@/interfaces/viatico.interface";
import type { EstadoViatico } from "@/interfaces/budgetInfo.interface";

type ViaticoApiRecord = Record<string, unknown>;

const getStringValue = (
  item: ViaticoApiRecord,
  ...keys: string[]
): string => {
  for (const key of keys) {
    const value = item[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return "";
};

export function viaticoParse(viaticosInfo: ViaticosResponse[],estados?:EstadoViatico[]): Viatico[] {
    const parsedInfo = viaticosInfo.map((item) => {
      const apiItem = item as unknown as ViaticoApiRecord;

      return {
        accion: item.Accion,
        correlativo: `${item.no_solicitud}-${item.Año_Solicitud}`,
        justificacion: item.justificacion,
        coordinador: item.Jefe_Director,
        subgerente: item.Subgerente,
        anio: item.Año_Solicitud,
        unidad: item.Unidad,
        solicitante: item.Solicitante,
        estado: item.Estado,
        totalViaticos: +item.Total_viaticos,
        costoViaticos: +item.costo_viatico+item.Pasajes,
        fechaCreacion: getStringValue(apiItem, "fecha_ing", "fecha_elaboracion", "fecha_creacion"),
        fechaInicio: getStringValue(
          apiItem,
          "fecha_ini",
          "fecha_inicio",
          "fechaInicio",
          "Fecha_Inicio",
          "FechaInicio",
          "Fecha Inicio",
        ),
        fechaFin: getStringValue(
          apiItem,
          "fecha_fin",
          "fecha_final",
          "fecha_fin_comision",
          "fechaFin",
          "Fecha_Fin",
          "FechaFin",
          "Fecha Fin",
        ),
        destino: getStringValue(apiItem, "destino", "Destino")
          .split("-")
          .map((d) => d.trim())
          .filter(Boolean),
        horaInicio: item.hora_ini,
        horaFin: item.hora_fin,
        utilizaVehiculo: item.utiliza_vehiculo === 1,
        kilometraje: item.Kilometraje,
        pasajes: item.Pasajes,
        usuarioIngreso: item.usuario_ing,
        estado_general: estados?.find(e => e.estado_viatico === item.Estado.trim())?.estado_general || 'Desconocido',
      };
    });
    return parsedInfo;
}

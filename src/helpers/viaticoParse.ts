import type { ViaticosResponse } from "@/interfaces/viatico.response";
import type { Viatico } from "@/interfaces/viatico.interface";
import type { EstadoViatico } from "@/interfaces/budgetInfo.interface";

export function viaticoParse(viaticosInfo: ViaticosResponse[],estados?:EstadoViatico[]): Viatico[] {
    const parsedInfo = viaticosInfo.map((item) => ({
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
        fechaCreacion: new Date(item.fecha_ing),
        fechaInicio: new Date(item.fecha_ini),
        fechaFin: new Date(item.fecha_fin),
        destino: item.destino.split("-").map((d) => d.trim()),
        horaInicio: item.hora_ini,
        horaFin: item.hora_fin,
        utilizaVehiculo: item.utiliza_vehiculo === 1,
        kilometraje: item.Kilometraje,
        pasajes: item.Pasajes,
        usuarioIngreso: item.usuario_ing,
        estado_general: estados?.find(e => e.estado_viatico === item.Estado.trim())?.estado_general || 'Desconocido',
    }));
    return parsedInfo;
}

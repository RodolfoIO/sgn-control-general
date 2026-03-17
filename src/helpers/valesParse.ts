import type { Vale, ValeInsumo } from "@/interfaces/vale.interface";
import type { ValesResponse } from "@/interfaces/vale.response";
import { parseCurrency } from "./parseCurrency";
import type { EstadoVale } from "@/interfaces/budgetInfo.interface";

export function valeParse(valesInfo: ValesResponse[],estados: EstadoVale[]): Vale[] {
  const grouped = valesInfo.reduce<Record<string, Vale>>((acc, item) => {
    const correlativo = `${item.no_solicitud}-${item.anio_solicitud}`;

    const costoEstimado = parseCurrency(item.Costo_Estimado);

    const costoReal = item.Costo_Real ? parseCurrency(item.Costo_Real) : null;

    const insumo: ValeInsumo = {
      descripcion: item.descripcion,
      codigoInsumo:
        item.codigo_insumo && item.codigo_insumo !== 0
          ? item.codigo_insumo.toString()
          : undefined,
      codigoPresentacion:
        item.codigo_presentacion && item.codigo_presentacion !== 0
          ? item.codigo_presentacion.toString()
          : undefined,
      cantidad: item.cantidad ?? 0,
      costoEstimado,
      costoReal,
    };

    if (!acc[correlativo]) {
      acc[correlativo] = {
        accion: item.Accion,
        correlativo,
        justificacion: item.justificacion,
        subgerente: item.Subgerente,
        descripcionGeneral: item.Accion,
        anio: item.anio_solicitud,
        solicitante: item.Solicitante,
        estadoVale: item.Estado_Vale.trim(),
        fechaVale: new Date(item.fecha_vale),
        insumos: [],
        totalEstimado: 0,
        totalReal: 0,
        estado_general: estados.find(e => e.estado_vale === item.Estado_Vale.trim())?.estado_general || 'Desconocido',
      };
    }

    acc[correlativo].insumos.push(insumo);

    acc[correlativo].totalEstimado += costoEstimado;

    if (costoReal !== null) {
      acc[correlativo].totalReal =
        (acc[correlativo].totalReal ?? 0) + costoReal;
    }

    return acc;
  }, {});

  return Object.values(grouped).map((vale) => ({
    ...vale,
    totalReal: vale.totalReal === 0 ? null : vale.totalReal,
  }));
}

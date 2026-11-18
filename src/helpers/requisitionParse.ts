import type {
  Requisition,
  RequisitionItem,
} from "@/interfaces/requisition.interface";
import type { RequisitionResponse } from "@/interfaces/requisition.response";
import { parseCurrency } from "./parseCurrency";
import type { EstadoRequisiciones } from "@/interfaces/budgetInfo.interface";
import { normalizeWhitespace } from "./normalizeWhitespace";

export function requisitionParse(
  requisitionRes: RequisitionResponse[],
  estados: EstadoRequisiciones[],
): Requisition[] {
  const estadoGeneralByPedido = new Map(
    estados.map((estado) => [
      normalizeWhitespace(estado.estado_pedido),
      normalizeWhitespace(estado.estado_general),
    ]),
  );

  const grouped = requisitionRes.reduce<Record<string, Requisition>>(
    (acc, item) => {
      const correlativo = item.Correlativo
        ? `${item.Correlativo}-${item.Año}`
        : `${item.No_Global}-${item.Año}`;
      const estadoPedido = normalizeWhitespace(item.Estado_Pedido);

      const costoEstimado = parseCurrency(item.Total_Costo_Estimado);

      const costoReal = item.Total_Costo_Real
        ? parseCurrency(item.Total_Costo_Real)
        : null;

      const requisitionItem: RequisitionItem = {
        descripcion: item.Descripcion_Bien_Servicio,
        tipoPedido: item.Tipo_Pedido,
        cantidad: item.cantidad,
        codigoInsumo:
          item.codigo_insumo && item.codigo_insumo !== 0
            ? item.codigo_insumo.toString()
            : undefined,
        codigoPresentacion:
          item.codigo_presentacion && item.codigo_presentacion !== 0
            ? item.codigo_presentacion.toString()
            : undefined,
        costoEstimado,
        costoReal,
        proveedor: item.Proveedor ?? null,
        ordenCompra:
          item.no_orden_compra && item.no_orden_compra !== 0
            ? item.no_orden_compra.toString()
            : null,
      };

      if (!acc[correlativo]) {
        acc[correlativo] = {
          anio: +item.Año,
          accion: item.Accion,
          noGlobal: +item.No_Global,
          correlativo: item.Correlativo
            ? `${item.Correlativo}-${item.Año}`
            : null,

          solicitante: item.Solicitante,
          aprobadoPor: item.Subgerente,
          estadoPedido,

          fechaRequisicion: new Date(item.Fecha_Requisicion),
          fechaIngresoACompras: item.fecha_ingreso_compras
            ? new Date(item.fecha_ingreso_compras)
            : null,

          justificacion: item.Justificacion,
          historialCompras: item.Historial_Compras,
          observaciones: item.Observaciones,

          multianual: item.multianual === 1,
          estatusCompras: item.Estatus ?? null,

          items: [],
          totalEstimado: 0,
          totalReal: 0,
          estadoGeneral: estadoGeneralByPedido.get(estadoPedido) ?? "Desconocido",
        };
      }

      acc[correlativo].items.push(requisitionItem);

      // 🔹 Sumamos por item (ya vienen como total por línea)
      acc[correlativo].totalEstimado += costoEstimado;

      if (costoReal !== null) {
        acc[correlativo].totalReal =
          (acc[correlativo].totalReal ?? 0) + costoReal;
      }

      return acc;
    },
    {},
  );

  return Object.values(grouped).map((req) => ({
    ...req,
    totalReal: req.totalReal === 0 ? null : req.totalReal,
  }));
}

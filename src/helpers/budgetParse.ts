import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";
import { requisitionParse } from "./requisitionParse";
import { valeParse } from "./valesParse";

export function budgetParse(budgetInfo: BudgetInfoResponse): BudgetInfo {
  const {
    informacionPresupuestaria,
    requisiciones,
    vales,
    viaticos,
    gastos,
  } = budgetInfo;

  return {
    requisiciones: requisitionParse(requisiciones),
    vales: valeParse(vales),
    presupuestoAsignado:
      informacionPresupuestaria.presupuestoAsignado.map((item) => ({
        documento: item.documento,
        fecha: new Date(item.fecha),
        anio: item.año,
        presupuesto: parseFloat(
          item.presupuesto.replace(/[^0-9.-]+/g, "")
        ),
      })),

    trasladoFondos:
      informacionPresupuestaria.trasladoFondos.map((item) => ({
        traslado: item.traslado,
        fecha: new Date(item.fecha),
        anio: new Date(item.fecha).getFullYear(),
        monto: Number(item.monto),
        descripcion: item.descripcion,
      })),

    estadoRequisiciones:
      informacionPresupuestaria.estadoRequisiciones,

    categoriaGastos:
      informacionPresupuestaria.categoriaGastos,

    estadoVales:
      informacionPresupuestaria.estadoVales,

    estadoViaticos:
      informacionPresupuestaria.estadoViaticos,
      
    viaticos: viaticos.map((item) => ({
      anio: item.Año_Solicitud,
      unidad: item.Unidad,
      solicitante: item.Solicitante,
      estado: item.Estado,
      totalViaticos: +item.costo_viatico,
      fechaInicio: new Date(item.fecha_ini),
      fechaFin: new Date(item.fecha_fin),
    })),
    gastos: gastos.map((item) => ({
      anio: item.anio_solicitud,
      unidad: item.Unidad,
      descripcion: item.descripcion,
      totalGasto: parseFloat(
        item.Total_Gasto.replace(/[^0-9.-]+/g, "")
      ),
      estadoPedido: item.Estado_Pedido,
      fechaGasto: new Date(item.fecha_gasto),
    })),
  };
}
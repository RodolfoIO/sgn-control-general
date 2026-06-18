import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";

export function budgetParse(budgetInfo?: BudgetInfoResponse): BudgetInfo {

  if (!budgetInfo) {
    return {
      presupuestoAsignado: [],
      trasladoFondos: [],
      estadoRequisiciones: [],
      categoriaGastos: [],
      estadoVales: [],
      estadoViaticos: [],
      compromisosPresupuestarios: [],
    };
  }
  
  return {
    presupuestoAsignado:
      budgetInfo.presupuestoAsignado.map((item) => ({
        documento: item.documento,
        fecha: new Date(item.fecha),
        anio: item.año,
        presupuesto: parseFloat(
          item.presupuesto.replace(/[^0-9.-]+/g, "")
        ),
      })),

    trasladoFondos:
      budgetInfo.trasladoFondos.map((item) => ({
        traslado: item.traslado,
        fecha: new Date(item.fecha),
        anio: new Date(item.fecha).getFullYear(),
        monto: Number(item.monto),
        descripcion: item.descripcion,
      })),

    estadoRequisiciones:
      budgetInfo.estadoRequisiciones,

    categoriaGastos:
      budgetInfo.categoriaGastos,

    estadoVales:
      budgetInfo.estadoVales,

    estadoViaticos:
      budgetInfo.estadoViaticos,
      
    compromisosPresupuestarios: budgetInfo.compromisosPresupuestarios,
    
  };
}
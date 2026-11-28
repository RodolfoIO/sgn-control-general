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
    presupuestoAsignado: budgetInfo.presupuestoAsignado.map((item) => ({
      ...item,
      fecha: new Date(item.fecha),
    })),
    trasladoFondos: budgetInfo.trasladoFondos.map((item) => ({
      ...item,
      fecha: new Date(item.fecha),
    })),
    estadoRequisiciones: budgetInfo.estadoRequisiciones,
    categoriaGastos: budgetInfo.categoriaGastos,
    estadoVales: budgetInfo.estadoVales,
    estadoViaticos: budgetInfo.estadoViaticos,
    compromisosPresupuestarios: budgetInfo.compromisosPresupuestarios,
  };
}

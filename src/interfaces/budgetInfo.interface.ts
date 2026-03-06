import type { Requisition } from "./requisition.interface";
import type { Vale } from "./vale.interface";

export interface BudgetInfo {
  presupuestoAsignado: PresupuestoAsignado[];
  trasladoFondos: TrasladoFondo[];
  estadoRequisiciones: EstadoRequisiciones[];
  categoriaGastos: CategoriaGasto[];
  estadoVales: EstadoVale[];
  estadoViaticos: EstadoViatico[];

  // 🔥 Nuevas APIs externas
  requisiciones: Requisition[];
  vales: Vale[];
  viaticos: Viatico[];
  gastos: Gasto[];
}


export interface Viatico {
  anio: number;
  unidad: string;
  solicitante: string | null;
  estado: string;
  totalViaticos: number;
  fechaInicio: Date;
  fechaFin: Date;
}
export interface Gasto {
  anio: number;
  unidad: string;
  descripcion: string;
  totalGasto: number;
  estadoPedido: string;
  fechaGasto: Date;
}

export interface PresupuestoAsignado {
  anio: number;
  presupuesto: number;
  documento: string;
  fecha: Date;
}

export interface TrasladoFondo {
  traslado: string;
  fecha: Date;
  monto: number;
  descripcion: string;
  anio: number;
}

export interface CategoriaGasto {
  numero_gasto: string;
  tipo_gasto: string;
}

export interface EstadoRequisiciones {
  estado_pedido: string;
  estado_general: string;
}

export interface EstadoVale {
  estado_vale: string;
  estado_general: string;
}

export interface EstadoViatico {
  estado_viatico: string;
  estado_general: string;
}

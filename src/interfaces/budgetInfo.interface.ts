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
export interface RequisitionItem {
  descripcion: string;
  tipoPedido: string;
  cantidad: number;
  codigoInsumo?: string;
  codigoPresentacion?: string;

  costoEstimado: number;
  costoReal: number | null;

  proveedor: string | null;
  ordenCompra: string | null;
}
export interface Requisition {
  anio: number;
  accion: string;
  noGlobal: number;
  correlativo: string | null;

  solicitante: string;
  aprobadoPor: string;
  estadoPedido: string;

  fechaRequisicion: Date;
  fechaIngresoACompras: Date | null;

  justificacion: string;
  historialCompras: string;
  observaciones: string;

  multianual: boolean;

  estatusCompras: string | null;

  items: RequisitionItem[];

  totalEstimado: number;
  totalReal: number | null;
}
export interface ValeInsumo {
  descripcion: string;
  codigoInsumo?: string;
  codigoPresentacion?: string;
  cantidad: number;
  costoEstimado: number;
  costoReal: number | null;
}
export interface Vale {
  accion: string;
  correlativo: string;
  justificacion: string;
  subgerente: string;
  descripcionGeneral: string;
  anio: number;
  solicitante: string;
  estadoVale: string;
  fechaVale: Date;

  insumos: ValeInsumo[];

  totalEstimado: number;
  totalReal: number | null;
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

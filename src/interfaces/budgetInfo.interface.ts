export interface BudgetInfo {
  presupuestoAsignado: PresupuestoAsignado[];
  trasladoFondos: TrasladoFondo[];
  estadoRequisiciones: EstadoRequisiciones[];
  categoriaGastos: CategoriaGasto[];
  estadoVales: EstadoVale[];
  estadoViaticos: EstadoViatico[];
  compromisosPresupuestarios: CompromisosPresupuestarios[];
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
  codificado: boolean;
}

export interface EstadoVale {
  estado_vale: string;
  estado_general: string;
}

export interface EstadoViatico {
  estado_viatico: string;
  estado_general: string;
}

export interface CompromisosPresupuestarios {
  anio: number;
  compromiso: string;
  monto: number;
}

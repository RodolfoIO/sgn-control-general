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
  id: string;
  anio: number;
  presupuesto: number;
  documento: string;
  fecha: Date;
}

export interface TrasladoFondo {
  id: string;
  traslado: string;
  fecha: Date;
  monto: number;
  descripcion: string;
  anio: number;
}

export interface CategoriaGasto {
  id: string;
  numero_gasto: string;
  tipo_gasto: string;
}

export interface EstadoRequisiciones {
  id: string;
  estado_pedido: string;
  estado_general: string;
  codificado: boolean;
}

export interface EstadoVale {
  id: string;
  estado_vale: string;
  estado_general: string;
}

export interface EstadoViatico {
  id: string;
  estado_viatico: string;
  estado_general: string;
}

export interface CompromisosPresupuestarios {
  id: string;
  anio: number;
  compromiso: string;
  monto: number;
}

export interface BudgetInfoResponse {
  presupuestoAsignado: PresupuestoAsignadoResponse[];
  trasladoFondos: TrasladoFondoResponse[];
  estadoRequisiciones: EstadoRequisicionesResponse[];
  categoriaGastos: CategoriaGastoResponse[];
  estadoVales: EstadoValeResponse[];
  estadoViaticos: EstadoViaticoResponse[];
  compromisosPresupuestarios: CompromisosPresupuestariosResponse[];
}

export interface CategoriaGastoResponse {
  id: string;
  numero_gasto: string;
  tipo_gasto: string;
}

export interface EstadoRequisicionesResponse {
  id: string;
  estado_pedido: string;
  estado_general: string;
  codificado: boolean;
}

export interface EstadoValeResponse {
  id: string;
  estado_vale: string;
  estado_general: string;
}

export interface EstadoViaticoResponse {
  id: string;
  estado_viatico: string;
  estado_general: string;
}

export interface PresupuestoAsignadoResponse {
  id: string;
  anio: number;
  presupuesto: number;
  documento: string;
  fecha: string;
}

export interface TrasladoFondoResponse {
  id: string;
  traslado: string;
  fecha: string;
  anio: number;
  monto: number;
  descripcion: string;
}

export interface CompromisosPresupuestariosResponse {
  id: string;
  anio: number;
  compromiso: string;
  monto: number;
}

export type BudgetRecordType =
  | "presupuesto_asignado"
  | "traslado_fondo"
  | "compromiso"
  | "estado_requisicion"
  | "categoria_gasto"
  | "estado_vale"
  | "estado_viatico";

export type BudgetRecord =
  | PresupuestoAsignadoResponse
  | TrasladoFondoResponse
  | CompromisosPresupuestariosResponse
  | EstadoRequisicionesResponse
  | CategoriaGastoResponse
  | EstadoValeResponse
  | EstadoViaticoResponse;

export interface PresupuestoAsignadoInput {
  anio: number;
  presupuesto: number;
  documento: string;
  fecha: string;
}

export interface TrasladoFondoInput {
  traslado: string;
  fecha: string;
  monto: number;
  descripcion: string;
}

export interface CompromisoInput {
  anio: number;
  compromiso: string;
  monto: number;
}

export interface EstadoRequisicionInput {
  estado_pedido: string;
  estado_general: string;
  codificado: boolean;
}

export interface CategoriaGastoInput {
  numero_gasto: string;
  tipo_gasto: string;
}

export interface EstadoValeInput {
  estado_vale: string;
  estado_general: string;
}

export interface EstadoViaticoInput {
  estado_viatico: string;
  estado_general: string;
}

export type BudgetRecordInput =
  | PresupuestoAsignadoInput
  | TrasladoFondoInput
  | CompromisoInput
  | EstadoRequisicionInput
  | CategoriaGastoInput
  | EstadoValeInput
  | EstadoViaticoInput;

export interface SaveBudgetRecordVariables {
  tipo: BudgetRecordType;
  id?: string | null;
  datos: BudgetRecordInput;
}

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

    estadoGeneral: string;
  }
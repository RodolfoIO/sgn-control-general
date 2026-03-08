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
    estado_general: string;
  }
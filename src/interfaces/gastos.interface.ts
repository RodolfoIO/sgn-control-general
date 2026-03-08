export interface Gasto {
    accion: string;
    correlativo: string;
    anio: number;
    descripcion: string;
    cantidad: number;
    costoUnitario: number;
    totalGasto: number;
    estadoPedido: string;
    fechaGasto: Date;
    categoria: string;
  }
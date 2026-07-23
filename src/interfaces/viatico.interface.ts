export interface Viatico {
    accion: string;
    correlativo: string;
    justificacion: string;
    coordinador: string;
    subgerente: string;
    anio: number;
    unidad: string;
    solicitante: string | null;
    estado: string;
    totalViaticos: number;
    costoViaticos: number;
    fechaCreacion: string;
    fechaInicio: string;
    fechaFin: string;
    destino: string[];
    horaInicio: number;
    horaFin: number;
    utilizaVehiculo: boolean;
    kilometraje: number;
    pasajes: number;
    usuarioIngreso: string;
    estado_general: string;
  }
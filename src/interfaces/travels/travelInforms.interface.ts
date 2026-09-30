export type Priority =
    | "baja"
    | "media"
    | "alta"
    | "urgente";

export type ReportType =
    | "deficiencia"
    | "observacion"
    | "oportunidad de mejora"
    | "punto a favor";

export type ReportStatus =
    | "pendiente"
    | "en curso"
    | "en ejecucion"
    | "finalizada"
    | "fuera de tiempo";

export interface TravelInformFacility {
    id: string;
    informe_id: string;
    instalacion_id: string;
    instalacion_nombre: string;
    fecha_inicio: string;
    fecha_fin: string;
    reportes?: TravelInformReport[];
}

export interface TravelInformReport {
    id: string;
    informe_instalacion_id: string;
    tipo_reporte: ReportType;
    prioridad: Priority;
    descripcion: string;
    estado: ReportStatus;
    estado_actual?: ReportStatus;
  
    observacion?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    url_imagen?: string;
    updated_at?: string;
    url_imagen_despues?: string;
    observacion_finalizado?: string;
  }

export interface TravelInform {
    id: string;
    fecha_elaboracion: string;
    viatico_id: string;
    colaborador_id: string;
    nombres: string;
    apellidos:string;
    justificacion: string;
    anio: string;
    fecha_inicio: string;
    fecha_fin: string;
    destino: string[];
    porcentaje_avance: number;
    es_confirmado: boolean;
    informe_instalacion?: TravelInformFacility[];
}

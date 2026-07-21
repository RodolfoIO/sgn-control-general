type Estado = "pendiente" | "en curso" | "en ejecucion" | "finalizada" | "fuera de tiempo";

export interface TravelActivity {
    id: string;
    area_id: string;
    descripcion: string;
    estado: Estado;
    fecha_fin: Date;
}

export interface TravelComissions {
    id: string;
    viatico_id: string;
    anio: string;
    instalacion_id: string;
    instalacion_nombre: string;
    colaborador_id: string;
    colaborador_nombre: string;
    fecha_comision: Date;
    actividades: TravelActivity[];
}
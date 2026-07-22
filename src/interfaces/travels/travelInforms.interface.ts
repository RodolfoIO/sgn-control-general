export interface NewTravelInformData {
    anio: string;
    viatico_id: string;
    colaborador_id: string;
    fecha_inicio: Date;
    fecha_fin: Date;
    destino: string[];
}

interface Actividad {
    estado: "pendiente" | "en_proceso" | "finalizada";
  }

export interface TravelInforms {
    id: string;
    fecha_elaboracion: Date;
    viatico_id: string;
    colaborador_id: string;
    nombres: string;
    apellidos:string;
    anio: string;
    fecha_inicio: Date;
    fecha_fin: Date;
    destino: string[];
    actividades: Actividad[];
}
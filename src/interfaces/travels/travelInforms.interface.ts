export interface NewTravelInformData {
    anio: string;
    viatico_id: string;
    colaborador_id: string;
}

export interface TravelInforms {
    id: string;
    created_at: Date;
    viatico_id: string;
    colaborador_id: string;
    nombres: string;
    apellidos:string;
    anio: string;
}
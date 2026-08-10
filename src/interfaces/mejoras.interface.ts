type Cuatrimestre =
    "primer cuatrimestre" |
    "segundo cuatrimestre" |
    "tercer cuatrimestre";

export interface MejorasInterface {
    id: string;
    region: string;
    instalacion_deportiva: string;
    descripcion: string;
    detalles: string;
    fecha_elaboracion: Date;
    tipo_gestion: string;
    imagen_antes: string;
    imagen_despues: string;
    cuatrimestre: Cuatrimestre;
    mes: string;
    anio: number;
    instalacion_id: string;
}
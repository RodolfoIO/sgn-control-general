type Cuatrimestre =
    "primer cuatrimestre" |
    "segundo cuatrimestre" |
    "tercer cuatrimestre";

export interface MejorasRespose {
    success: boolean;
    total:   number;
    data:    AccionesMejora[];
}

export interface AccionesMejora {
    "Marca temporal":                         Date;
    "Selecciones su región":                  string;
    "Instalación deportiva":                  string;
    "Instalación deportivo":                  string;
    "Instalación Deportiva":                  string;
    "Descripción del proyecto":               string;
    "Detalles de lo realizado":               string;
    "Fecha de elaboración":                   Date;
    "Tipo de gestión":                        string;
    "Imagen de antes proyecto de mejora":     string;
    "Imagen de evidencia proyecto de mejora": string;
    instalacion_deportiva:                    string;
    mes: string;
    anio: number;
    cuatrimestre: Cuatrimestre;
    region: string;
    instalacion_id: string;
    url_cloudinary: string;
    url_cloudinary_antes: string;
    actividad_id: string;
}

export interface ManualActivitiesResponse {
    success: boolean;
    total:   number;
    data:    ActivityData[];
}

export interface ActivityData {
    actividad_id:            string;
    fecha_fin:               Date;
    mes:                     string;
    accion_especifica:       string;
    estatus:                 string;
    estado:                  string;
    fecha_reprogramacion:    Date;
    motivo_cancelacion:      string;
    region:                  string;
    instalacion_normalizada: string;
    administrador:           string;
    municipio:               string;
    departamento:            string;
    supabase_instalacion_id: string;
    url_antes_normalizado:   string;
    url_despues_normalizado: string;
    anio:                    number;
}
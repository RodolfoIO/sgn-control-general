export interface Facility {
    id:                   string;
    nombre_instalacion:   string;
    direccion:            string;
    municipio:            string;
    departamento:         string;
    region:               string;
    tipo_instalacion:     string;
    administrador:        string;
    encargado:            string;
    telefono_encargado:   string;
    areas_deportivas:       string[];
    telefono_instalacion: string;
    es_activo:               boolean;
    es_sede_regional:        boolean;
    usufructo_inicio:     Date;
    usufructo_fin:        Date;
    es_propiedad_cdag:       boolean;
    url_ubicacion:        string;
    director_colaborador_id: string;
    url_imagen:            string;
    nombre_ticket: string;
}
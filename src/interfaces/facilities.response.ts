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

export interface FacilityManagementResponse {
    id: string;
    nombre_instalacion: string;
    direccion: string | null;
    municipio: string | null;
    departamento: string | null;
    region_id: string | null;
    region: string | null;
    tipo_instalacion_id: string | null;
    tipo_instalacion: string | null;
    administrador: string | null;
    encargado: string | null;
    telefono_encargado: string | null;
    areas_deportivas: string[] | null;
    telefono_instalacion: string | null;
    es_activo: boolean | null;
    es_sede_regional: boolean | null;
    usufructo_inicio: string | null;
    usufructo_fin: string | null;
    es_propiedad_cdag: boolean | null;
    url_ubicacion: string | null;
    url_imagen: string | null;
    created_at: string | null;
    actualizado_por: string | null;
    actualizado_por_nombre: string | null;
    actualizado_at: string | null;
}

export interface FacilityCatalogOptionResponse {
    id: string;
    nombre: string;
}

export interface FacilityCatalogResponse {
    regiones: FacilityCatalogOptionResponse[];
    tipos_instalacion: FacilityCatalogOptionResponse[];
}

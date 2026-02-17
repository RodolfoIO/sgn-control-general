export interface Facility {
    ID:                   number;
    nombre_instalacion:   string;
    direccion:            string;
    municipio:            string;
    departamento:         string;
    region:               string;
    romano_region:        string;
    numero_region:        string;
    tipo_instalacion:     string;
    administrador:        string;
    puesto:               string;
    encargado:            string;
    telefono_encargado:   string;
    area_deportiva:       string;
    telefono_instalacion: string;
    activo:               boolean;
    sede_regional:        boolean;
    usufructo_inicio:     string;
    usufructo_fin:        string;
    propiedad_cdag:       boolean;
    url_ubicacion:        string;
    creado_por:           string;
    fecha_creacion:       Date;
    actualizado_por:      string;
    fecha_actualizacion:  string;
    manual_mantenimiento: boolean;
}
export interface FacilityManagementRecord {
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
  areas_deportivas: string[];
  telefono_instalacion: string | null;
  es_activo: boolean;
  es_sede_regional: boolean;
  usufructo_inicio: string | null;
  usufructo_fin: string | null;
  es_propiedad_cdag: boolean;
  url_ubicacion: string | null;
  url_imagen: string | null;
  created_at: string | null;
  actualizado_por: string | null;
  actualizado_por_nombre: string | null;
  actualizado_at: string | null;
}

export interface FacilityCatalogOption {
  id: string;
  nombre: string;
}

export interface FacilityCatalogs {
  regiones: FacilityCatalogOption[];
  tipos_instalacion: FacilityCatalogOption[];
}

export interface FacilityFormInput {
  id: string | null;
  nombre_instalacion: string;
  direccion: string | null;
  municipio: string | null;
  departamento: string | null;
  region_id: string;
  tipo_instalacion_id: string;
  administrador: string | null;
  telefono_instalacion: string | null;
  areas_deportivas: string[];
  es_sede_regional: boolean;
  usufructo_inicio: string | null;
  usufructo_fin: string | null;
  es_propiedad_cdag: boolean;
  url_ubicacion: string | null;
  url_imagen: string | null;
}

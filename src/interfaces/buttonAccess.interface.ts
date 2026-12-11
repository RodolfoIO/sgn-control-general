export interface Acceso {
  id: string;
  created_at?: string | null;
  nombre: string;
  enlace: string;
  coordinacion: string;
  etiquetas: string[] | null;
  roles_autorizados: string[] | null;
  areas_autorizadas: string[] | null;
  actualizado_por?: string | null;
  actualizado_at?: string | null;
}

export interface AccesoFormInput {
  id: string | null;
  nombre: string;
  enlace: string;
  coordinacion: string;
  etiquetas: string[];
  roles_autorizados: string[];
  areas_autorizadas: string[];
}

export interface AccesoCatalogos {
  roles: string[];
  areas: string[];
  coordinaciones: string[];
}

export type MaintenanceStatus =
  | "programada"
  | "en_ejecucion"
  | "fuera_de_tiempo"
  | "finalizada";

export type MaintenanceHistoryOperation =
  | "crear"
  | "editar"
  | "reasignar"
  | "finalizar";

export interface MaintenanceInstallation {
  id: string;
  nombre: string;
  es_activo: boolean;
  region: string | null;
  administrador_id: string | null;
  administrador_nombre: string | null;
}

export interface MaintenanceWork {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo_elemento_id: string;
  tipo_elemento: string;
  categoria_id: string;
  categoria: string;
  categoria_codigo: string;
  subcategoria_id: string;
  subcategoria: string;
  es_activo: boolean;
  created_at: string | null;
  actualizado_at: string | null;
}

export interface MaintenanceWorkInput {
  id: string | null;
  nombre: string;
  descripcion: string | null;
  tipo_elemento_id: string;
}

export interface MaintenanceCategory {
  id: string;
  codigo: string;
  nombre: string;
  orden: number;
}

export interface MaintenanceSubcategory {
  id: string;
  categoria_id: string;
  codigo: string;
  nombre: string;
  orden: number;
  es_activo: boolean;
}

export interface MaintenanceElementType {
  id: string;
  subcategoria_id: string;
  categoria_id: string;
  nombre: string;
  es_activo: boolean;
  aplicacion_arquitectonica: string | null;
}

export interface MaintenanceCatalogs {
  instalaciones: MaintenanceInstallation[];
  trabajos: MaintenanceWork[];
  categorias: MaintenanceCategory[];
  subcategorias: MaintenanceSubcategory[];
  tipos_elemento: MaintenanceElementType[];
}

export interface MaintenanceResponsible {
  id: string;
  nombre: string;
  es_activo: boolean;
  es_administrador: boolean;
}

export interface MaintenanceEligibleArea {
  id: string;
  area_padre_id: string | null;
  nombre: string;
  tipo_area: string;
  ruta: string;
  elementos_coincidentes: number;
  unidades_coincidentes: number;
  seleccionable: boolean;
}

export interface MaintenanceAreaSnapshot {
  area_id: string;
  nombre: string;
  ruta: string;
}

export interface MaintenanceProgramacion {
  id: string;
  instalacion_id: string;
  instalacion_nombre: string;
  region: string | null;
  trabajo_id: string;
  trabajo_nombre: string;
  trabajo_descripcion: string | null;
  tipo_elemento_id: string;
  tipo_elemento_nombre: string;
  responsable_id: string;
  responsable_nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
  observaciones: string | null;
  finalizada: boolean;
  finalizacion_descripcion: string | null;
  finalizacion_evidencia_url: string | null;
  finalizado_at: string | null;
  created_at: string | null;
  actualizado_at: string | null;
  estado: MaintenanceStatus;
  areas: MaintenanceAreaSnapshot[];
}

export interface MaintenanceProgramacionInput {
  id: string | null;
  instalacion_id: string;
  trabajo_id: string;
  responsable_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  observaciones: string | null;
  areas_ids: string[];
}

export interface MaintenanceFinalizeInput {
  id: string;
  descripcion: string;
  evidencia_url: string;
}

export interface MaintenanceReassignInput {
  id: string;
  responsable_id: string;
  motivo: string | null;
}

export interface MaintenanceHistoryEntry {
  id: string;
  operacion: MaintenanceHistoryOperation;
  motivo: string | null;
  datos_anteriores: unknown;
  datos_nuevos: unknown;
  cambiado_por: string | null;
  cambiado_por_nombre: string;
  cambiado_at: string | null;
}

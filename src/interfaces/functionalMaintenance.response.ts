export interface MaintenanceInstallationResponse {
  id: string;
  nombre: string;
  es_activo: boolean | null;
  region: string | null;
  administrador_id: string | null;
  administrador_nombre: string | null;
}

export interface MaintenanceWorkResponse {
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
  es_activo: boolean | null;
  created_at: string | null;
  actualizado_at: string | null;
}

export interface MaintenanceCategoryResponse {
  id: string;
  codigo: string;
  nombre: string;
  orden: number | string;
}

export interface MaintenanceSubcategoryResponse {
  id: string;
  categoria_id: string;
  codigo: string;
  nombre: string;
  orden: number | string;
  es_activo: boolean | null;
}

export interface MaintenanceElementTypeResponse {
  id: string;
  subcategoria_id: string;
  categoria_id: string;
  nombre: string;
  es_activo: boolean | null;
  aplicacion_arquitectonica: string | null;
}

export interface MaintenanceCatalogResponse {
  instalaciones: MaintenanceInstallationResponse[] | null;
  trabajos: MaintenanceWorkResponse[] | null;
  categorias: MaintenanceCategoryResponse[] | null;
  subcategorias: MaintenanceSubcategoryResponse[] | null;
  tipos_elemento: MaintenanceElementTypeResponse[] | null;
}

export interface MaintenanceResponsibleResponse {
  id: string;
  nombre: string;
  es_activo: boolean | null;
  es_administrador: boolean | null;
}

export interface MaintenanceEligibleAreaResponse {
  id: string;
  area_padre_id: string | null;
  nombre: string;
  tipo_area: string;
  ruta: string;
  elementos_coincidentes: number | string;
  unidades_coincidentes: number | string;
  seleccionable: boolean | null;
}

export interface MaintenanceAreaSnapshotResponse {
  area_id: string;
  nombre: string;
  ruta: string;
}

export interface MaintenanceProgramacionResponse {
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
  finalizada: boolean | null;
  finalizacion_descripcion: string | null;
  finalizacion_evidencia_url: string | null;
  finalizado_at: string | null;
  created_at: string | null;
  actualizado_at: string | null;
  estado: string;
  areas: MaintenanceAreaSnapshotResponse[] | null;
}

export interface MaintenanceHistoryResponse {
  id: string;
  operacion: string;
  motivo: string | null;
  datos_anteriores: unknown;
  datos_nuevos: unknown;
  cambiado_por: string | null;
  cambiado_por_nombre: string | null;
  cambiado_at: string | null;
}

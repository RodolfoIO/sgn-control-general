export interface AreaInstallationResponse {
  id: string;
  nombre: string;
  es_activo: boolean | null;
  region: string | null;
}

export interface AreaSportResponse {
  id: number;
  nombre: string;
  es_activo: boolean | null;
}

export interface AreaElementResponse {
  id: string;
  tipo_elemento_id: string;
  tipo_elemento: string;
  aplicacion_arquitectonica: string | null;
  categoria_id: string;
  categoria_codigo: string;
  categoria: string;
  categoria_orden: number | string;
  subcategoria_id: string;
  subcategoria_codigo: string;
  subcategoria: string;
  subcategoria_orden: number | string;
  cantidad: number | string;
  potencia_watts: number | string | null;
  largo_m: number | string | null;
  ancho_m: number | string | null;
  codigo_insumo: string | null;
  codigo_presentacion: string | null;
  notas: string | null;
  es_activo: boolean | null;
  actualizado_at: string | null;
}

export interface AreaManagementResponse {
  id: string;
  instalacion_id: string;
  instalacion_nombre: string;
  instalacion_es_activo: boolean | null;
  area_padre_id: string | null;
  area_padre_nombre: string | null;
  tipo_area_id: string;
  tipo_area: string;
  tipo_area_es_activo: boolean | null;
  nombre: string;
  notas: string | null;
  es_activo: boolean | null;
  created_at: string | null;
  actualizado_por: string | null;
  actualizado_at: string | null;
  deportes: AreaSportResponse[] | null;
  elementos: AreaElementResponse[] | null;
  totales_categoria: AreaElementTotalResponse[] | null;
  totales_subcategoria: AreaElementTotalResponse[] | null;
  elementos_activos: number | string | null;
  cantidad_elementos_activos: number | string | null;
  potencia_total_watts: number | string | null;
  superficie_total_m2: number | string | null;
}

export interface FacilityAreaSummaryResponse {
  id: string;
  instalacion_id: string;
  area_padre_id: string | null;
  tipo_area_id: string;
  es_activo: boolean | null;
  deportes: AreaSportResponse[] | null;
}

export interface AreaElementTotalResponse {
  categoria_id: string;
  categoria: string;
  categoria_orden: number | string;
  subcategoria_id?: string;
  subcategoria?: string;
  subcategoria_orden?: number | string;
  cantidad_elementos: number | string;
  potencia_total_watts: number | string;
  superficie_total_m2: number | string;
}

export interface AreaTypeResponse {
  id: string;
  nombre: string;
  es_activo: boolean | null;
}

export interface ElementCategoryResponse {
  id: string;
  codigo: string;
  nombre: string;
  orden: number | string;
}

export interface ElementSubcategoryResponse {
  id: string;
  categoria_id: string;
  codigo: string;
  nombre: string;
  orden: number | string;
  es_activo: boolean | null;
}

export interface ElementTypeResponse {
  id: string;
  subcategoria_id: string;
  categoria_id: string;
  nombre: string;
  es_activo: boolean | null;
  aplicacion_arquitectonica: string | null;
}

export interface AreaCatalogResponse {
  instalaciones: AreaInstallationResponse[] | null;
  deportes: AreaSportResponse[] | null;
  tipos_area: AreaTypeResponse[] | null;
  categorias_elemento: ElementCategoryResponse[] | null;
  subcategorias_elemento: ElementSubcategoryResponse[] | null;
  tipos_elemento: ElementTypeResponse[] | null;
}

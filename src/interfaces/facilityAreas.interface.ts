export interface AreaInstallationOption {
  id: string;
  nombre: string;
  es_activo: boolean;
  region: string | null;
}

export interface AreaSport {
  id: number;
  nombre: string;
  es_activo: boolean;
}

export type ArchitecturalApplication = "piso" | "pared" | "techo" | "otro";

export interface AreaElement {
  id: string;
  tipo_elemento_id: string;
  tipo_elemento: string;
  aplicacion_arquitectonica: ArchitecturalApplication | null;
  categoria_id: string;
  categoria_codigo: string;
  categoria: string;
  categoria_orden: number;
  subcategoria_id: string;
  subcategoria_codigo: string;
  subcategoria: string;
  subcategoria_orden: number;
  cantidad: number;
  potencia_watts: number | null;
  largo_m: number | null;
  ancho_m: number | null;
  codigo_insumo: string | null;
  codigo_presentacion: string | null;
  notas: string | null;
  es_activo: boolean;
  actualizado_at: string | null;
}

export interface FacilityArea {
  id: string;
  instalacion_id: string;
  instalacion_nombre: string;
  instalacion_es_activo: boolean;
  area_padre_id: string | null;
  area_padre_nombre: string | null;
  tipo_area_id: string;
  tipo_area: string;
  tipo_area_es_activo: boolean;
  nombre: string;
  notas: string | null;
  es_activo: boolean;
  created_at: string | null;
  actualizado_por: string | null;
  actualizado_at: string | null;
  deportes: AreaSport[];
  elementos: AreaElement[];
  totales_categoria: AreaElementTotal[];
  totales_subcategoria: AreaElementTotal[];
  elementos_activos: number;
  cantidad_elementos_activos: number;
  potencia_total_watts: number;
  superficie_total_m2: number;
}

export interface FacilityAreaSummarySource {
  instalacion_id: string;
  area_padre_id: string | null;
  tipo_area_id: string;
  es_activo: boolean;
  deporte_ids: number[];
}

export interface FacilityAreaSummaryRow {
  instalacion_id: string;
  instalacion_nombre: string;
  instalacion_es_activo: boolean;
  region: string | null;
  total_areas: number;
  areas_activas: number;
  areas_principales: number;
  subareas: number;
  tipos_area_distintos: number;
  deportes_distintos: number;
}

export interface FacilityAreaRegionSummary {
  region: string;
  instalaciones: number;
  total_areas: number;
  areas_activas: number;
  areas_principales: number;
  subareas: number;
  tipos_area_distintos: number;
  deportes_distintos: number;
  filas: FacilityAreaSummaryRow[];
}

export interface AreaElementTotal {
  categoria_id: string;
  categoria: string;
  categoria_orden: number;
  subcategoria_id: string | null;
  subcategoria: string | null;
  subcategoria_orden: number | null;
  cantidad_elementos: number;
  potencia_total_watts: number;
  superficie_total_m2: number;
}

export interface FacilityAreaInput {
  id: string | null;
  instalacion_id: string;
  area_padre_id: string | null;
  tipo_area_id: string;
  nombre: string;
  notas: string | null;
  deportes_ids: number[];
}

export interface AreaElementInput {
  id: string | null;
  area_id: string;
  tipo_elemento_id: string;
  cantidad: number;
  potencia_watts: number | null;
  largo_m: number | null;
  ancho_m: number | null;
  codigo_insumo: string | null;
  codigo_presentacion: string | null;
  notas: string | null;
}

export interface ElementTypeInput {
  id: string | null;
  subcategoria_id: string;
  nombre: string;
  aplicacion_arquitectonica: ArchitecturalApplication | null;
}

export interface AreaType {
  id: string;
  nombre: string;
  es_activo: boolean;
}

export interface AreaTypeInput {
  id: string | null;
  nombre: string;
}

export interface ElementCategory {
  id: string;
  codigo: string;
  nombre: string;
  orden: number;
}

export interface ElementSubcategory {
  id: string;
  categoria_id: string;
  codigo: string;
  nombre: string;
  orden: number;
  es_activo: boolean;
}

export interface ElementSubcategoryInput {
  id: string | null;
  categoria_id: string;
  nombre: string;
}

export interface ElementType {
  id: string;
  subcategoria_id: string;
  categoria_id: string;
  nombre: string;
  es_activo: boolean;
  aplicacion_arquitectonica: ArchitecturalApplication | null;
}

export interface AreaCatalogs {
  instalaciones: AreaInstallationOption[];
  deportes: AreaSport[];
  tipos_area: AreaType[];
  categorias_elemento: ElementCategory[];
  subcategorias_elemento: ElementSubcategory[];
  tipos_elemento: ElementType[];
}

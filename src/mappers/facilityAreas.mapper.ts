import type {
  AreaCatalogResponse,
  AreaElementResponse,
  AreaElementTotalResponse,
  AreaManagementResponse,
  FacilityAreaSummaryResponse,
} from "@/interfaces/facilityAreas.response";
import type {
  AreaCatalogs,
  AreaElement,
  ArchitecturalApplication,
  FacilityArea,
  FacilityAreaSummarySource,
} from "@/interfaces/facilityAreas.interface";

const nullableText = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const toNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const nullableNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const architecturalApplication = (
  value: string | null | undefined,
): ArchitecturalApplication | null =>
  value === "piso" || value === "pared" || value === "techo" || value === "otro"
    ? value
    : null;

const mapAreaElement = (response: AreaElementResponse): AreaElement => ({
  id: response.id,
  tipo_elemento_id: response.tipo_elemento_id,
  tipo_elemento: response.tipo_elemento,
  aplicacion_arquitectonica: architecturalApplication(response.aplicacion_arquitectonica),
  categoria_id: response.categoria_id,
  categoria_codigo: response.categoria_codigo,
  categoria: response.categoria,
  categoria_orden: toNumber(response.categoria_orden),
  subcategoria_id: response.subcategoria_id,
  subcategoria_codigo: response.subcategoria_codigo,
  subcategoria: response.subcategoria,
  subcategoria_orden: toNumber(response.subcategoria_orden),
  cantidad: toNumber(response.cantidad),
  potencia_watts: nullableNumber(response.potencia_watts),
  largo_m: nullableNumber(response.largo_m),
  ancho_m: nullableNumber(response.ancho_m),
  codigo_insumo: nullableText(response.codigo_insumo),
  codigo_presentacion: nullableText(response.codigo_presentacion),
  notas: nullableText(response.notas),
  es_activo: response.es_activo ?? true,
  actualizado_at: response.actualizado_at,
});

const mapAreaElementTotal = (response: AreaElementTotalResponse) => ({
  categoria_id: response.categoria_id,
  categoria: response.categoria,
  categoria_orden: toNumber(response.categoria_orden),
  subcategoria_id: response.subcategoria_id ?? null,
  subcategoria: nullableText(response.subcategoria),
  subcategoria_orden: response.subcategoria_orden === undefined
    ? null
    : toNumber(response.subcategoria_orden),
  cantidad_elementos: toNumber(response.cantidad_elementos),
  potencia_total_watts: toNumber(response.potencia_total_watts),
  superficie_total_m2: toNumber(response.superficie_total_m2),
});

export const mapFacilityAreaResponse = (
  response: AreaManagementResponse,
): FacilityArea => ({
  id: response.id,
  instalacion_id: response.instalacion_id,
  instalacion_nombre: response.instalacion_nombre,
  instalacion_es_activo: response.instalacion_es_activo ?? true,
  area_padre_id: response.area_padre_id,
  area_padre_nombre: nullableText(response.area_padre_nombre),
  tipo_area_id: response.tipo_area_id,
  tipo_area: response.tipo_area,
  tipo_area_es_activo: response.tipo_area_es_activo ?? true,
  nombre: response.nombre,
  notas: nullableText(response.notas),
  es_activo: response.es_activo ?? true,
  created_at: response.created_at,
  actualizado_por: response.actualizado_por,
  actualizado_at: response.actualizado_at,
  deportes: (response.deportes ?? []).map((sport) => ({
    id: sport.id,
    nombre: sport.nombre,
    es_activo: sport.es_activo ?? true,
  })),
  elementos: (response.elementos ?? []).map(mapAreaElement),
  totales_categoria: (response.totales_categoria ?? []).map(mapAreaElementTotal),
  totales_subcategoria: (response.totales_subcategoria ?? []).map(mapAreaElementTotal),
  elementos_activos: toNumber(response.elementos_activos),
  cantidad_elementos_activos: toNumber(response.cantidad_elementos_activos),
  potencia_total_watts: toNumber(response.potencia_total_watts),
  superficie_total_m2: toNumber(response.superficie_total_m2),
});

export const mapFacilityAreaSummaryResponse = (
  response: FacilityAreaSummaryResponse,
): FacilityAreaSummarySource => ({
  instalacion_id: response.instalacion_id,
  area_padre_id: response.area_padre_id,
  tipo_area_id: response.tipo_area_id,
  es_activo: response.es_activo ?? true,
  deporte_ids: (response.deportes ?? []).map((sport) => sport.id),
});

export const mapAreaCatalogResponse = (
  response: AreaCatalogResponse,
): AreaCatalogs => ({
  instalaciones: (response.instalaciones ?? []).map((installation) => ({
    id: installation.id,
    nombre: installation.nombre,
    es_activo: installation.es_activo ?? true,
    region: nullableText(installation.region),
  })),
  deportes: (response.deportes ?? []).map((sport) => ({
    id: sport.id,
    nombre: sport.nombre,
    es_activo: sport.es_activo ?? true,
  })),
  tipos_area: (response.tipos_area ?? []).map((type) => ({
    id: type.id,
    nombre: type.nombre,
    es_activo: type.es_activo ?? true,
  })),
  categorias_elemento: (response.categorias_elemento ?? []).map((category) => ({
    id: category.id,
    codigo: category.codigo,
    nombre: category.nombre,
    orden: toNumber(category.orden),
  })),
  subcategorias_elemento: (response.subcategorias_elemento ?? []).map((subcategory) => ({
    id: subcategory.id,
    categoria_id: subcategory.categoria_id,
    codigo: subcategory.codigo,
    nombre: subcategory.nombre,
    orden: toNumber(subcategory.orden),
    es_activo: subcategory.es_activo ?? true,
  })),
  tipos_elemento: (response.tipos_elemento ?? []).map((type) => ({
    id: type.id,
    subcategoria_id: type.subcategoria_id,
    categoria_id: type.categoria_id,
    nombre: type.nombre,
    es_activo: type.es_activo ?? true,
    aplicacion_arquitectonica: architecturalApplication(type.aplicacion_arquitectonica),
  })),
});

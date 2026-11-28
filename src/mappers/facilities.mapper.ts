import type {
  FacilityCatalogOption,
  FacilityCatalogs,
  FacilityManagementRecord,
} from "@/interfaces/facilities.interface";
import type {
  FacilityCatalogResponse,
  FacilityManagementResponse,
} from "@/interfaces/facilities.response";

const nullableText = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const mapFacilityManagementResponse = (
  response: FacilityManagementResponse,
): FacilityManagementRecord => ({
  id: response.id,
  nombre_instalacion: response.nombre_instalacion,
  direccion: nullableText(response.direccion),
  municipio: nullableText(response.municipio),
  departamento: nullableText(response.departamento),
  region_id: response.region_id,
  region: nullableText(response.region),
  tipo_instalacion_id: response.tipo_instalacion_id,
  tipo_instalacion: nullableText(response.tipo_instalacion),
  administrador: nullableText(response.administrador),
  encargado: nullableText(response.encargado),
  telefono_encargado: nullableText(response.telefono_encargado),
  areas_deportivas: response.areas_deportivas?.filter(Boolean) ?? [],
  telefono_instalacion: nullableText(response.telefono_instalacion),
  es_activo: response.es_activo ?? true,
  es_sede_regional: response.es_sede_regional ?? false,
  usufructo_inicio: response.usufructo_inicio,
  usufructo_fin: response.usufructo_fin,
  es_propiedad_cdag: response.es_propiedad_cdag ?? false,
  url_ubicacion: nullableText(response.url_ubicacion),
  url_imagen: nullableText(response.url_imagen),
  created_at: response.created_at,
  actualizado_por: response.actualizado_por,
  actualizado_por_nombre: nullableText(response.actualizado_por_nombre),
  actualizado_at: response.actualizado_at,
});

const mapCatalogOption = (
  option: FacilityCatalogResponse["regiones"][number],
): FacilityCatalogOption => ({
  id: option.id,
  nombre: option.nombre,
});

export const mapFacilityCatalogResponse = (
  response: FacilityCatalogResponse,
): FacilityCatalogs => ({
  regiones: (response.regiones ?? []).map(mapCatalogOption),
  tipos_instalacion: (response.tipos_instalacion ?? []).map(mapCatalogOption),
});

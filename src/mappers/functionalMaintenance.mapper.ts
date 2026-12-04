import type {
  MaintenanceCatalogResponse,
  MaintenanceEligibleAreaResponse,
  MaintenanceHistoryResponse,
  MaintenanceProgramacionResponse,
  MaintenanceResponsibleResponse,
} from "@/interfaces/functionalMaintenance.response";
import type {
  MaintenanceCatalogs,
  MaintenanceEligibleArea,
  MaintenanceHistoryEntry,
  MaintenanceHistoryOperation,
  MaintenanceProgramacion,
  MaintenanceResponsible,
  MaintenanceStatus,
} from "@/interfaces/functionalMaintenance.interface";

const nullableText = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const toNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const maintenanceStatus = (value: string | null | undefined): MaintenanceStatus => {
  if (value === "programada" || value === "en_ejecucion") return value;
  if (value === "fuera_de_tiempo" || value === "finalizada") return value;
  return "programada";
};

const historyOperation = (
  value: string | null | undefined,
): MaintenanceHistoryOperation => {
  if (value === "crear" || value === "editar" || value === "reasignar" || value === "finalizar") {
    return value;
  }
  return "editar";
};

export const mapMaintenanceCatalogResponse = (
  response: MaintenanceCatalogResponse,
): MaintenanceCatalogs => ({
  instalaciones: (response.instalaciones ?? []).map((installation) => ({
    id: installation.id,
    nombre: installation.nombre,
    es_activo: installation.es_activo ?? true,
    region: nullableText(installation.region),
    administrador_id: installation.administrador_id,
    administrador_nombre: nullableText(installation.administrador_nombre),
  })),
  trabajos: (response.trabajos ?? []).map((work) => ({
    id: work.id,
    nombre: work.nombre,
    descripcion: nullableText(work.descripcion),
    tipo_elemento_id: work.tipo_elemento_id,
    tipo_elemento: work.tipo_elemento,
    categoria_id: work.categoria_id,
    categoria: work.categoria,
    categoria_codigo: work.categoria_codigo,
    subcategoria_id: work.subcategoria_id,
    subcategoria: work.subcategoria,
    es_activo: work.es_activo ?? true,
    created_at: work.created_at,
    actualizado_at: work.actualizado_at,
  })),
  categorias: (response.categorias ?? [])
    .map((category) => ({
      id: category.id,
      codigo: category.codigo,
      nombre: category.nombre,
      orden: toNumber(category.orden),
    }))
    .sort((left, right) => left.orden - right.orden),
  subcategorias: (response.subcategorias ?? [])
    .map((subcategory) => ({
      id: subcategory.id,
      categoria_id: subcategory.categoria_id,
      codigo: subcategory.codigo,
      nombre: subcategory.nombre,
      orden: toNumber(subcategory.orden),
      es_activo: subcategory.es_activo ?? true,
    }))
    .sort((left, right) => left.orden - right.orden),
  tipos_elemento: (response.tipos_elemento ?? []).map((elementType) => ({
    id: elementType.id,
    subcategoria_id: elementType.subcategoria_id,
    categoria_id: elementType.categoria_id,
    nombre: elementType.nombre,
    es_activo: elementType.es_activo ?? true,
    aplicacion_arquitectonica: nullableText(elementType.aplicacion_arquitectonica),
  })),
});

export const mapMaintenanceResponsibleResponse = (
  response: MaintenanceResponsibleResponse,
): MaintenanceResponsible => ({
  id: response.id,
  nombre: response.nombre,
  es_activo: response.es_activo ?? true,
  es_administrador: response.es_administrador ?? false,
});

export const mapMaintenanceEligibleAreaResponse = (
  response: MaintenanceEligibleAreaResponse,
): MaintenanceEligibleArea => ({
  id: response.id,
  area_padre_id: response.area_padre_id,
  nombre: response.nombre,
  tipo_area: response.tipo_area,
  ruta: response.ruta,
  elementos_coincidentes: toNumber(response.elementos_coincidentes),
  unidades_coincidentes: toNumber(response.unidades_coincidentes),
  seleccionable: response.seleccionable ?? false,
});

export const mapMaintenanceProgramacionResponse = (
  response: MaintenanceProgramacionResponse,
): MaintenanceProgramacion => ({
  id: response.id,
  instalacion_id: response.instalacion_id,
  instalacion_nombre: response.instalacion_nombre,
  region: nullableText(response.region),
  trabajo_id: response.trabajo_id,
  trabajo_nombre: response.trabajo_nombre,
  trabajo_descripcion: nullableText(response.trabajo_descripcion),
  tipo_elemento_id: response.tipo_elemento_id,
  tipo_elemento_nombre: response.tipo_elemento_nombre,
  responsable_id: response.responsable_id,
  responsable_nombre: response.responsable_nombre,
  fecha_inicio: response.fecha_inicio,
  fecha_fin: response.fecha_fin,
  observaciones: nullableText(response.observaciones),
  finalizada: response.finalizada ?? false,
  finalizacion_descripcion: nullableText(response.finalizacion_descripcion),
  finalizacion_evidencia_url: nullableText(response.finalizacion_evidencia_url),
  finalizado_at: response.finalizado_at,
  created_at: response.created_at,
  actualizado_at: response.actualizado_at,
  estado: maintenanceStatus(response.estado),
  areas: (response.areas ?? []).map((area) => ({
    area_id: area.area_id,
    nombre: area.nombre,
    ruta: area.ruta,
  })),
});

export const mapMaintenanceHistoryResponse = (
  response: MaintenanceHistoryResponse,
): MaintenanceHistoryEntry => ({
  id: response.id,
  operacion: historyOperation(response.operacion),
  motivo: nullableText(response.motivo),
  datos_anteriores: response.datos_anteriores,
  datos_nuevos: response.datos_nuevos,
  cambiado_por: response.cambiado_por,
  cambiado_por_nombre: nullableText(response.cambiado_por_nombre) ?? "Sistema",
  cambiado_at: response.cambiado_at,
});

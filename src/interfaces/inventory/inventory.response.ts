export interface InventoryTypeResponse {
  id: string;
  nombre: string;
  es_activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryAssetResponse {
  id: string;
  grupo_ingreso_id: string;
  numero_inventario: string;
  tipo_bien_id: string;
  tipo_bien: string;
  descripcion: string;
  serie: string | null;
  valor: number | string;
  operador_id: string;
  responsable_id: string;
  responsable: string;
  instalacion_id: string;
  instalacion: string;
  requisicion_clave: string;
  requisicion_anio: number;
  requisicion_numero_global: number;
  requisicion_correlativo: string | null;
  requisicion_accion: string;
  ultima_fecha_traslado: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryVoucherResponse {
  id: string;
  anio: number;
  numero: number;
  correlativo: string;
  destino_responsable_id: string;
  destino_responsable: string;
  destino_instalacion_id: string;
  destino_instalacion: string;
  fecha_traslado: string | null;
  fecha_envio_digital: string | null;
  fecha_recepcion_fisica: string | null;
  fecha_entrega_compras: string | null;
  enlace_onedrive: string | null;
  estado: "borrador" | "trasladado" | "cerrado" | "anulado";
  creado_por: string;
  cantidad_bienes: number;
  created_at: string;
  updated_at: string;
}

export interface InventoryTransferResponse {
  vale_id: string;
  bien_id: string;
  numero_inventario: string;
  correlativo: string;
  fecha_traslado: string;
  origen_responsable_id: string;
  origen_responsable: string;
  origen_instalacion_id: string;
  origen_instalacion: string;
  destino_responsable_id: string;
  destino_responsable: string;
  destino_instalacion_id: string;
  destino_instalacion: string;
  estado: "trasladado" | "cerrado";
  created_at: string;
}

export interface InventoryMaintenanceResponse {
  id: string;
  bien_id: string;
  numero_inventario?: string;
  bien_descripcion?: string;
  tipo: "mantenimiento" | "reparacion";
  fecha_realizada: string;
  descripcion: string;
  proveedor_taller: string;
  costo: number | string | null;
  observaciones: string | null;
  evidencia_url: string | null;
  creado_por?: string;
  created_at: string;
  updated_at: string;
}

export interface InventorySearchResponse {
  items: InventoryAssetResponse[];
  total: number;
  pagina: number;
  tamano: number;
}

export interface InventoryAssetDetailResponse {
  bien: InventoryAssetResponse;
  traslados: InventoryTransferResponse[];
  mantenimientos: InventoryMaintenanceResponse[];
}

export interface InventoryVoucherAssetResponse {
  bien_id: string;
  numero_inventario: string;
  descripcion: string;
  origen_responsable_id: string;
  origen_responsable: string;
  origen_instalacion_id: string;
  origen_instalacion: string;
}

export interface InventoryVoucherDetailResponse {
  vale: InventoryVoucherResponse;
  bienes: InventoryVoucherAssetResponse[];
}

export interface InventorySummaryResponse {
  total_bienes: number;
  valor_total: number | string;
  por_tipo: Array<{
    tipo_bien_id: string;
    tipo_bien: string;
    cantidad: number;
    valor: number | string;
  }>;
  por_instalacion: Array<{
    instalacion_id: string;
    instalacion: string;
    cantidad: number;
    valor: number | string;
  }>;
  ultimos_traslados: Array<{
    id: string;
    correlativo: string;
    fecha_traslado: string;
    destino_responsable: string;
    destino_instalacion: string;
    cantidad_bienes: number;
  }>;
  documentacion_pendiente: Array<{
    id: string;
    correlativo: string;
    fecha_traslado: string;
    fecha_envio_digital: string | null;
    fecha_recepcion_fisica: string | null;
    fecha_entrega_compras: string | null;
    enlace_onedrive: string | null;
  }>;
}

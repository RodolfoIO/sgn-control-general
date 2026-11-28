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
  numero_inventario: string | null;
  tipo_bien_id: string;
  tipo_bien: string;
  descripcion: string;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  valor: number | string | null;
  operador_id: string;
  responsable_id: string | null;
  responsable: string | null;
  instalacion_id: string | null;
  instalacion: string | null;
  requisicion_clave: string | null;
  requisicion_anio: number | null;
  requisicion_numero_global: number | null;
  requisicion_correlativo: string | null;
  requisicion_accion: string | null;
  metodo_compra?: "requisition" | "voucher";
  vale_compra_anio?: number | null;
  vale_compra_numero?: number | null;
  vale_compra_accion?: string | null;
  es_fungible: boolean | null;
  ultima_fecha_traslado: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryVoucherResponse {
  id: string;
  anio: number;
  numero: number;
  correlativo: string;
  origen_responsable_id: string;
  origen_responsable: string;
  origen_puesto: string | null;
  origen_instalacion_id: string;
  origen_instalacion: string;
  origen_region: string | null;
  destino_responsable_id: string;
  destino_responsable: string;
  destino_puesto: string | null;
  destino_instalacion_id: string;
  destino_instalacion: string;
  destino_region: string | null;
  fecha_traslado: string | null;
  fecha_recepcion_fisica: string | null;
  fecha_entrega_inventario: string | null;
  enlace_onedrive: string | null;
  observaciones: string | null;
  estado:
    | "borrador"
    | "trasladado"
    | "recibido_sgn"
    | "entregado_inventarios"
    | "cerrado"
    | "anulado";
  creado_por: string;
  anulado_at: string | null;
  anulado_por: string | null;
  anulacion_motivo: string | null;
  anulador_nombre: string | null;
  cantidad_bienes: number;
  numeros_inventario?: string | null;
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
  estado:
    | "trasladado"
    | "recibido_sgn"
    | "entregado_inventarios"
    | "cerrado";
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
  serie: string | null;
  valor: number | string | null;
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
    fecha_recepcion_fisica: string | null;
    fecha_entrega_inventario: string | null;
    enlace_onedrive: string | null;
  }>;
}

import type {
  InventoryAssetDetail,
  InventoryAsset,
  InventoryMaintenance,
  InventorySearchResult,
  InventorySummary,
  InventoryTransfer,
  InventoryType,
  InventoryVoucher,
  InventoryVoucherDetail,
} from "@/interfaces/inventory/inventory.interface";
import type {
  InventoryAssetDetailResponse,
  InventoryAssetResponse,
  InventoryMaintenanceResponse,
  InventorySearchResponse,
  InventorySummaryResponse,
  InventoryTransferResponse,
  InventoryTypeResponse,
  InventoryVoucherDetailResponse,
  InventoryVoucherResponse,
} from "@/interfaces/inventory/inventory.response";

const toNumber = (value: number | string | null) =>
  value === null ? null : Number(value);

export const mapInventoryType = (
  response: InventoryTypeResponse,
): InventoryType => ({
  id: response.id,
  name: response.nombre,
  isActive: response.es_activo,
});

export const mapInventoryAsset = (
  response: InventoryAssetResponse,
): InventoryAsset => ({
  id: response.id,
  entryGroupId: response.grupo_ingreso_id,
  inventoryNumber: response.numero_inventario,
  assetTypeId: response.tipo_bien_id,
  assetType: response.tipo_bien,
  description: response.descripcion,
  brand: response.marca,
  model: response.modelo,
  serialNumber: response.serie,
  value: toNumber(response.valor),
  operatorId: response.operador_id,
  responsibleId: response.responsable_id,
  responsibleName: response.responsable,
  facilityId: response.instalacion_id,
  facilityName: response.instalacion,
  purchaseMethod: response.metodo_compra ?? (response.vale_compra_numero != null ? "voucher" : "requisition"),
  requisition:
    response.requisicion_clave !== null &&
    response.requisicion_anio !== null &&
    response.requisicion_numero_global !== null &&
    response.requisicion_accion !== null
      ? {
          displayKey: response.requisicion_clave,
          year: response.requisicion_anio,
          globalNumber: response.requisicion_numero_global,
          correlation: response.requisicion_correlativo,
          action: response.requisicion_accion,
        }
      : null,
  purchaseVoucher:
    response.vale_compra_anio != null && response.vale_compra_numero != null
      ? {
          displayKey: `${response.vale_compra_numero}-${response.vale_compra_anio}`,
          year: response.vale_compra_anio,
          number: response.vale_compra_numero,
          action: response.vale_compra_accion ?? "",
        }
      : null,
  isFungible: response.es_fungible ?? false,
  lastTransferDate: response.ultima_fecha_traslado,
  createdAt: response.created_at,
  updatedAt: response.updated_at,
});

export const mapInventoryVoucher = (
  response: InventoryVoucherResponse,
): InventoryVoucher => ({
  id: response.id,
  year: response.anio,
  number: response.numero,
  correlation: response.correlativo,
  sourceResponsibleId: response.origen_responsable_id,
  sourceResponsibleName: response.origen_responsable,
  sourceFacilityId: response.origen_instalacion_id,
  sourceFacilityName: response.origen_instalacion,
  sourceRegion: response.origen_region,
  destinationResponsibleId: response.destino_responsable_id,
  destinationResponsibleName: response.destino_responsable,
  sourceJobTitle: response.origen_puesto,
  destinationJobTitle: response.destino_puesto,
  destinationFacilityId: response.destino_instalacion_id,
  destinationFacilityName: response.destino_instalacion,
  destinationRegion: response.destino_region,
  transferDate: response.fecha_traslado,
  physicalReceiptDate: response.fecha_recepcion_fisica,
  inventoryDeliveryDate: response.fecha_entrega_inventario,
  documentUrl: response.enlace_onedrive,
  observations: response.observaciones,
  status: response.estado,
  cancellationDate: response.anulado_at,
  cancellationReason: response.anulacion_motivo,
  cancelledBy: response.anulado_por,
  cancelledByName: response.anulador_nombre,
  assetCount: response.cantidad_bienes,
  createdAt: response.created_at,
  updatedAt: response.updated_at,
});

export const mapInventoryMaintenance = (
  response: InventoryMaintenanceResponse,
): InventoryMaintenance => ({
  id: response.id,
  assetId: response.bien_id,
  inventoryNumber: response.numero_inventario,
  assetDescription: response.bien_descripcion,
  type: response.tipo,
  performedDate: response.fecha_realizada,
  description: response.descripcion,
  provider: response.proveedor_taller,
  cost: toNumber(response.costo),
  notes: response.observaciones,
  evidenceUrl: response.evidencia_url,
  createdAt: response.created_at,
  updatedAt: response.updated_at,
});

export const mapInventoryTransfer = (
  response: InventoryTransferResponse,
): InventoryTransfer => ({
  voucherId: response.vale_id,
  assetId: response.bien_id,
  inventoryNumber: response.numero_inventario,
  correlation: response.correlativo,
  transferDate: response.fecha_traslado,
  originResponsibleName: response.origen_responsable,
  originFacilityName: response.origen_instalacion,
  destinationResponsibleName: response.destino_responsable,
  destinationFacilityName: response.destino_instalacion,
  status: response.estado,
});

export const mapInventorySearch = (
  response: InventorySearchResponse,
): InventorySearchResult => ({
  items: response.items.map(mapInventoryAsset),
  total: response.total,
  page: response.pagina,
  pageSize: response.tamano,
});

export const mapInventoryAssetDetail = (
  response: InventoryAssetDetailResponse,
): InventoryAssetDetail => ({
  asset: mapInventoryAsset(response.bien),
  transfers: response.traslados.map(mapInventoryTransfer),
  maintenance: response.mantenimientos.map(mapInventoryMaintenance),
});

export const mapInventoryVoucherDetail = (
  response: InventoryVoucherDetailResponse,
): InventoryVoucherDetail => ({
  voucher: mapInventoryVoucher(response.vale),
  assets: response.bienes.map((asset) => ({
    assetId: asset.bien_id,
    inventoryNumber: asset.numero_inventario,
    description: asset.descripcion,
    serialNumber: asset.serie,
    value: toNumber(asset.valor),
    originResponsibleId: asset.origen_responsable_id,
    originResponsibleName: asset.origen_responsable,
    originFacilityId: asset.origen_instalacion_id,
    originFacilityName: asset.origen_instalacion,
  })),
});

export const mapInventorySummary = (
  response: InventorySummaryResponse,
): InventorySummary => ({
  totalAssets: response.total_bienes,
  totalValue: Number(response.valor_total),
  byType: response.por_tipo.map((group) => ({
    id: group.tipo_bien_id,
    name: group.tipo_bien,
    quantity: group.cantidad,
    value: Number(group.valor),
  })),
  byFacility: response.por_instalacion.map((group) => ({
    id: group.instalacion_id,
    name: group.instalacion,
    quantity: group.cantidad,
    value: Number(group.valor),
  })),
  recentTransfers: response.ultimos_traslados.map((transfer) => ({
    id: transfer.id,
    correlation: transfer.correlativo,
    transferDate: transfer.fecha_traslado,
    destinationResponsibleName: transfer.destino_responsable,
    destinationFacilityName: transfer.destino_instalacion,
    assetCount: transfer.cantidad_bienes,
  })),
  pendingDocumentation: response.documentacion_pendiente.map((voucher) => ({
    id: voucher.id,
    correlation: voucher.correlativo,
    transferDate: voucher.fecha_traslado,
    physicalReceiptDate: voucher.fecha_recepcion_fisica,
    inventoryDeliveryDate: voucher.fecha_entrega_inventario,
    documentUrl: voucher.enlace_onedrive,
  })),
});

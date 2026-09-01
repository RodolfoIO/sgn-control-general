export type InventoryVoucherStatus =
  | "borrador"
  | "trasladado"
  | "cerrado"
  | "anulado";

export type InventoryMaintenanceType = "mantenimiento" | "reparacion";

export interface InventoryType {
  id: string;
  name: string;
  isActive: boolean;
}

export interface InventoryAsset {
  id: string;
  entryGroupId: string;
  inventoryNumber: string;
  assetTypeId: string;
  assetType: string;
  description: string;
  serialNumber: string | null;
  value: number;
  operatorId: string;
  responsibleId: string;
  responsibleName: string;
  facilityId: string;
  facilityName: string;
  requisition: RequisitionSnapshot;
  lastTransferDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RequisitionSnapshot {
  displayKey: string;
  year: number;
  globalNumber: number;
  correlation: string | null;
  action: string;
}

export interface BulkAssetRowInput {
  inventoryNumber: string;
  serialNumber?: string;
  value: number;
  responsibleId: string;
  facilityId: string;
}

export interface BulkAssetInput {
  assetTypeId: string;
  description: string;
  requisition: RequisitionSnapshot;
  assets: BulkAssetRowInput[];
}

export interface InventoryVoucher {
  id: string;
  year: number;
  number: number;
  correlation: string;
  destinationResponsibleId: string;
  destinationResponsibleName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  transferDate: string | null;
  digitalSentDate: string | null;
  physicalReceiptDate: string | null;
  purchasesDeliveryDate: string | null;
  documentUrl: string | null;
  status: InventoryVoucherStatus;
  assetCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryVoucherPage {
  items: InventoryVoucher[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InventoryVoucherInput {
  destinationResponsibleId: string;
  destinationFacilityId: string;
  assetIds: string[];
}

export interface InventoryVoucherDocumentationInput {
  voucherId: string;
  digitalSentDate: string | null;
  physicalReceiptDate: string | null;
  purchasesDeliveryDate: string | null;
  documentUrl: string | null;
}

export interface InventoryMaintenance {
  id: string;
  assetId: string;
  inventoryNumber?: string;
  assetDescription?: string;
  type: InventoryMaintenanceType;
  performedDate: string;
  description: string;
  provider: string;
  cost: number | null;
  notes: string | null;
  evidenceUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMaintenanceInput {
  id?: string;
  assetId: string;
  type: InventoryMaintenanceType;
  performedDate: string;
  description: string;
  provider: string;
  cost: number | null;
  notes: string | null;
  evidenceUrl: string | null;
}

export interface InventoryTransfer {
  voucherId: string;
  assetId: string;
  inventoryNumber: string;
  correlation: string;
  transferDate: string;
  originResponsibleName: string;
  originFacilityName: string;
  destinationResponsibleName: string;
  destinationFacilityName: string;
  status: "trasladado" | "cerrado";
}

export interface InventoryAssetDetail {
  asset: InventoryAsset;
  transfers: InventoryTransfer[];
  maintenance: InventoryMaintenance[];
}

export interface InventoryVoucherAsset {
  assetId: string;
  inventoryNumber: string;
  description: string;
  originResponsibleId: string;
  originResponsibleName: string;
  originFacilityId: string;
  originFacilityName: string;
}

export interface InventoryVoucherDetail {
  voucher: InventoryVoucher;
  assets: InventoryVoucherAsset[];
}

export interface InventorySearchResult {
  items: InventoryAsset[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InventorySummaryGroup {
  id: string;
  name: string;
  quantity: number;
  value: number;
}

export interface InventorySummary {
  totalAssets: number;
  totalValue: number;
  byType: InventorySummaryGroup[];
  byFacility: InventorySummaryGroup[];
  recentTransfers: Array<{
    id: string;
    correlation: string;
    transferDate: string;
    destinationResponsibleName: string;
    destinationFacilityName: string;
    assetCount: number;
  }>;
  pendingDocumentation: Array<{
    id: string;
    correlation: string;
    transferDate: string;
    digitalSentDate: string | null;
    physicalReceiptDate: string | null;
    purchasesDeliveryDate: string | null;
    documentUrl: string | null;
  }>;
}

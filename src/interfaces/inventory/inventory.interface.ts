export type InventoryVoucherStatus =
  | "borrador"
  | "trasladado"
  | "recibido_sgn"
  | "entregado_inventarios"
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
  inventoryNumber: string | null;
  assetTypeId: string;
  assetType: string;
  description: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  value: number | null;
  operatorId: string;
  responsibleId: string | null;
  responsibleName: string | null;
  facilityId: string | null;
  facilityName: string | null;
  purchaseMethod: PurchaseMethod;
  requisition: RequisitionSnapshot | null;
  purchaseVoucher: PurchaseVoucherSnapshot | null;
  isFungible: boolean;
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

export interface PurchaseVoucherSnapshot {
  displayKey: string;
  year: number;
  number: number;
  action: string;
  applicant?: string;
}

export type PurchaseMethod = "requisition" | "voucher";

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
  brand?: string;
  model?: string;
  isFungible: boolean;
  purchaseMethod: PurchaseMethod;
  requisition: RequisitionSnapshot | null;
  purchaseVoucher: PurchaseVoucherSnapshot | null;
  assets: BulkAssetRowInput[];
}

export interface InventoryAssetDraftRowInput {
  inventoryNumber: string;
  serialNumber: string;
  value: string;
  responsibleId: string;
  facilityId: string;
}

export interface InventoryAssetDraftInput {
  purchaseMethod: PurchaseMethod;
  requisition: Partial<RequisitionSnapshot> | null;
  purchaseVoucher: PurchaseVoucherSnapshot | null;
  assetTypeId: string;
  description: string;
  brand: string;
  model: string;
  isFungible: boolean;
  quantity: number;
  assets: InventoryAssetDraftRowInput[];
}

export interface InventoryAssetDraftSummary {
  id: string;
  description: string | null;
  requisitionKey: string | null;
  purchaseVoucherKey: string | null;
  assetCount: number;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryAssetDraft extends InventoryAssetDraftSummary {
  data: InventoryAssetDraftInput;
}

export interface InventoryAssetDraftConfirmation {
  draftId: string;
  entryGroupId: string;
  assetCount: number;
  alreadyConfirmed: boolean;
}

export interface InventoryVoucher {
  id: string;
  year: number;
  number: number;
  correlation: string;
  sourceResponsibleId: string;
  sourceResponsibleName: string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  sourceRegion: string | null;
  destinationResponsibleId: string;
  destinationResponsibleName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  destinationRegion: string | null;
  sourceJobTitle: string | null;
  destinationJobTitle: string | null;
  transferDate: string | null;
  physicalReceiptDate: string | null;
  inventoryDeliveryDate: string | null;
  documentUrl: string | null;
  observations: string | null;
  status: InventoryVoucherStatus;
  cancellationDate: string | null;
  cancellationReason: string | null;
  cancelledBy: string | null;
  cancelledByName: string | null;
  assetCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryVoucherEmailContact {
  collaboratorId: string;
  name: string;
  institutionalEmail: string | null;
  personalEmail: string | null;
}

export interface InventoryVoucherPage {
  items: InventoryVoucher[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InventoryVoucherFilters {
  year?: number;
  facilityId?: string;
  status?: InventoryVoucherStatus;
  term?: string;
}

export interface InventoryVoucherInput {
  sourceResponsibleId: string;
  sourceFacilityId: string;
  destinationResponsibleId: string;
  destinationFacilityId: string;
  assetIds: string[];
  observations?: string;
}

export interface InventoryAssetUpdateInput {
  id: string;
  inventoryNumber: string;
  assetTypeId: string;
  description: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  value: number;
  responsibleId: string;
  facilityId: string;
  purchaseMethod: PurchaseMethod;
  requisition: RequisitionSnapshot | null;
  purchaseVoucher: PurchaseVoucherSnapshot | null;
  isFungible: boolean;
}

export type InventoryVoucherDocumentationMilestone =
  | "recepcion_fisica"
  | "entrega_inventario"
  | "enlace_documental";

export interface InventoryVoucherDocumentationInput {
  voucherId: string;
  milestone: InventoryVoucherDocumentationMilestone;
  date?: string;
  documentUrl?: string;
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

export interface InventoryMaintenanceBatchInput {
  assetIds: string[];
  facilityId: string;
  assetTypeId: string;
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
  status:
    | "trasladado"
    | "recibido_sgn"
    | "entregado_inventarios"
    | "cerrado";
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
  serialNumber: string | null;
  value: number | null;
  originResponsibleId: string;
  originResponsibleName: string;
  originFacilityId: string;
  originFacilityName: string;
}

export interface InventoryVoucherDetail {
  voucher: InventoryVoucher;
  assets: InventoryVoucherAsset[];
}

export interface InventoryVoucherRecipient {
  collaboratorId: string;
  name: string;
  email: string | null;
  emailType: "institucional" | "personal" | null;
  isDestination: boolean;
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
    physicalReceiptDate: string | null;
    inventoryDeliveryDate: string | null;
    documentUrl: string | null;
  }>;
}

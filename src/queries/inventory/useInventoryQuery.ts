import {
  cancelInventoryVoucher,
  changeInventoryTypeStatus,
  closeInventoryVoucher,
  confirmInventoryAssetDraft,
  createInventoryAssetBatch,
  createInventoryType,
  createInventoryVoucher,
  discardInventoryAssetDraft,
  getInventoryAssetDraft,
  getInventoryAssetDrafts,
  getInventoryAssetDetail,
  getInventoryMaintenance,
  getInventoryMaintenanceAssetTypes,
  getInventorySummary,
  getInventoryTypes,
  getInventoryVoucherDetail,
  getInventoryVoucherRecipients,
  getInventoryVoucherEmailContacts,
  getInventoryVoucherYears,
  getInventoryVouchers,
  renameInventoryType,
  saveInventoryAssetDraft,
  saveInventoryMaintenance,
  saveInventoryMaintenanceBatch,
  searchInventoryAssets,
  searchInventoryOperationAssets,
  updateInventoryVoucher,
  updateInventoryAsset,
  updateInventoryVoucherDocumentation,
} from "@/api/inventory/inventory.api";
import type {
  BulkAssetInput,
  InventoryAssetDraftInput,
  InventoryMaintenanceInput,
  InventoryMaintenanceBatchInput,
  InventoryAssetUpdateInput,
  InventoryVoucherDocumentationInput,
  InventoryVoucherFilters,
  InventoryVoucherInput,
} from "@/interfaces/inventory/inventory.interface";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const inventoryKeys = {
  all: ["inventory"] as const,
  types: () => [...inventoryKeys.all, "types"] as const,
  assets: () => [...inventoryKeys.all, "assets"] as const,
  drafts: () => [...inventoryKeys.assets(), "drafts"] as const,
  draft: (id: string) => [...inventoryKeys.drafts(), id] as const,
  search: (term: string, hasNoResponsible: boolean, page: number, pageSize: number) =>
    [...inventoryKeys.assets(), "search", term, hasNoResponsible, page, pageSize] as const,
  operationAssets: (
    context: "vale" | "mantenimiento",
    responsibleId: string | undefined,
    facilityId: string | undefined,
    assetTypeId: string | undefined,
    term: string,
    page: number,
    pageSize: number,
  ) =>
    [
      ...inventoryKeys.assets(),
      "operation",
      context,
      responsibleId,
      facilityId,
      assetTypeId,
      term,
      page,
      pageSize,
    ] as const,
  detail: (id: string) => [...inventoryKeys.assets(), "detail", id] as const,
  summary: () => [...inventoryKeys.all, "summary"] as const,
  vouchers: () => [...inventoryKeys.all, "vouchers"] as const,
  voucherList: (page: number, pageSize: number, filters: InventoryVoucherFilters) =>
    [...inventoryKeys.vouchers(), "list", page, pageSize, filters] as const,
  voucherYears: () => [...inventoryKeys.vouchers(), "years"] as const,
  voucherDetail: (id: string) =>
    [...inventoryKeys.vouchers(), "detail", id] as const,
  maintenance: () => [...inventoryKeys.all, "maintenance"] as const,
  maintenanceAssetTypes: (facilityId: string) =>
    [...inventoryKeys.maintenance(), "asset-types", facilityId] as const,
};

export const useInventoryTypesQuery = () =>
  useQuery({
    queryKey: inventoryKeys.types(),
    queryFn: getInventoryTypes,
  });

export const useInventorySearchQuery = (
  term: string,
  page: number,
  pageSize = 20,
  hasNoResponsible = false,
) =>
  useQuery({
    queryKey: inventoryKeys.search(term, hasNoResponsible, page, pageSize),
    queryFn: () => searchInventoryAssets(term, hasNoResponsible, page, pageSize),
  });

export const useInventoryAssetDetailQuery = (id: string) =>
  useQuery({
    queryKey: inventoryKeys.detail(id),
    queryFn: () => getInventoryAssetDetail(id),
    enabled: Boolean(id),
  });

export const useInventoryAssetDraftsQuery = (enabled = true) =>
  useQuery({
    queryKey: inventoryKeys.drafts(),
    queryFn: getInventoryAssetDrafts,
    enabled,
  });

export const useInventoryAssetDraftQuery = (id?: string) =>
  useQuery({
    queryKey: inventoryKeys.draft(id ?? ""),
    queryFn: () => getInventoryAssetDraft(id ?? ""),
    enabled: Boolean(id),
  });

export const useInventoryOperationAssetsQuery = (
  context: "vale" | "mantenimiento",
  responsibleId: string | undefined,
  facilityId: string | undefined,
  assetTypeId: string | undefined,
  term: string,
  page = 1,
  pageSize = 50,
) =>
  useQuery({
    queryKey: inventoryKeys.operationAssets(
      context,
      responsibleId,
      facilityId,
      assetTypeId,
      term,
      page,
      pageSize,
    ),
    queryFn: () =>
      searchInventoryOperationAssets(
        context,
        responsibleId,
        facilityId,
        assetTypeId,
        term,
        page,
        pageSize,
      ),
    enabled: context === "mantenimiento"
      ? Boolean(facilityId && assetTypeId)
      : Boolean(responsibleId && facilityId),
  });

export const useInventorySummaryQuery = () =>
  useQuery({
    queryKey: inventoryKeys.summary(),
    queryFn: getInventorySummary,
  });

export const useInventoryVouchersQuery = (
  page = 1,
  pageSize = 20,
  filters: InventoryVoucherFilters = {},
) =>
  useQuery({
    queryKey: inventoryKeys.voucherList(page, pageSize, filters),
    queryFn: () => getInventoryVouchers(page, pageSize, filters),
  });

export const useInventoryVoucherYearsQuery = () =>
  useQuery({
    queryKey: inventoryKeys.voucherYears(),
    queryFn: getInventoryVoucherYears,
  });

export const useInventoryVoucherDetailQuery = (id?: string) =>
  useQuery({
    queryKey: inventoryKeys.voucherDetail(id ?? ""),
    queryFn: () => getInventoryVoucherDetail(id ?? ""),
    enabled: Boolean(id),
  });

export const useInventoryVoucherRecipientsQuery = (id?: string) =>
  useQuery({
    queryKey: [...inventoryKeys.vouchers(), "recipients", id ?? ""],
    queryFn: () => getInventoryVoucherRecipients(id ?? ""),
    enabled: Boolean(id),
  });

export const useInventoryVoucherEmailContactsQuery = () =>
  useQuery({
    queryKey: [...inventoryKeys.vouchers(), "email-contacts"],
    queryFn: getInventoryVoucherEmailContacts,
    staleTime: 1000 * 60 * 15,
  });

export const useInventoryMaintenanceQuery = () =>
  useQuery({
    queryKey: inventoryKeys.maintenance(),
    queryFn: getInventoryMaintenance,
  });

export const useInventoryMaintenanceAssetTypesQuery = (facilityId: string) =>
  useQuery({
    queryKey: inventoryKeys.maintenanceAssetTypes(facilityId),
    queryFn: () => getInventoryMaintenanceAssetTypes(facilityId),
    enabled: Boolean(facilityId),
  });

const useInvalidateInventory = () => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
};

export const useCreateInventoryTypeMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: createInventoryType,
    onSuccess: invalidate,
  });
};

export const useRenameInventoryTypeMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      renameInventoryType(id, name),
    onSuccess: invalidate,
  });
};

export const useChangeInventoryTypeStatusMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      changeInventoryTypeStatus(id, isActive),
    onSuccess: invalidate,
  });
};

export const useCreateInventoryAssetBatchMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (input: BulkAssetInput) => createInventoryAssetBatch(input),
    onSuccess: invalidate,
  });
};

export const useSaveInventoryAssetDraftMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id?: string;
      version?: number;
      data: InventoryAssetDraftInput;
    }) => saveInventoryAssetDraft(input),
    onSuccess: (draft) => {
      queryClient.setQueryData(inventoryKeys.draft(draft.id), draft);
      queryClient.invalidateQueries({ queryKey: inventoryKeys.drafts() });
    },
  });
};

export const useConfirmInventoryAssetDraftMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: confirmInventoryAssetDraft,
    onSuccess: invalidate,
  });
};

export const useDiscardInventoryAssetDraftMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: discardInventoryAssetDraft,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: inventoryKeys.drafts() }),
  });
};

export const useUpdateInventoryAssetMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (input: InventoryAssetUpdateInput) => updateInventoryAsset(input),
    onSuccess: invalidate,
  });
};

export const useCreateInventoryVoucherMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (input: InventoryVoucherInput) => createInventoryVoucher(input),
    onSuccess: invalidate,
  });
};

export const useUpdateInventoryVoucherMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: InventoryVoucherInput }) =>
      updateInventoryVoucher(id, input),
    onSuccess: invalidate,
  });
};

export const useUpdateInventoryVoucherDocumentationMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (input: InventoryVoucherDocumentationInput) =>
      updateInventoryVoucherDocumentation(input),
    onSuccess: invalidate,
  });
};

export const useCloseInventoryVoucherMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: closeInventoryVoucher,
    onSuccess: invalidate,
  });
};

export const useCancelInventoryVoucherMutation = () => {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (input: { id: string; reason: string }) =>
      cancelInventoryVoucher(input.id, input.reason),
    onSuccess: invalidate,
  });
};

export const useSaveInventoryMaintenanceMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InventoryMaintenanceInput) =>
      saveInventoryMaintenance(input),
    onSuccess: (_, input) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.maintenance() });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.detail(input.assetId),
      });
    },
  });
};

export const useSaveInventoryMaintenanceBatchMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InventoryMaintenanceBatchInput) =>
      saveInventoryMaintenanceBatch(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
  });
};

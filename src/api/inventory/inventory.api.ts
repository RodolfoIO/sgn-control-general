import type {
  BulkAssetInput,
  InventoryAssetDetail,
  InventoryMaintenance,
  InventoryMaintenanceInput,
  InventorySearchResult,
  InventorySummary,
  InventoryType,
  InventoryVoucherDetail,
  InventoryVoucherDocumentationInput,
  InventoryVoucherInput,
  InventoryVoucherPage,
} from "@/interfaces/inventory/inventory.interface";
import type {
  InventoryAssetDetailResponse,
  InventoryMaintenanceResponse,
  InventorySearchResponse,
  InventorySummaryResponse,
  InventoryTypeResponse,
  InventoryVoucherDetailResponse,
  InventoryVoucherResponse,
} from "@/interfaces/inventory/inventory.response";
import {
  mapInventoryAssetDetail,
  mapInventoryMaintenance,
  mapInventorySearch,
  mapInventorySummary,
  mapInventoryType,
  mapInventoryVoucher,
  mapInventoryVoucherDetail,
} from "@/mappers/inventory/inventory.mapper";
import { supabase } from "@/supabase/client";

const throwIfError = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

export const getInventoryTypes = async (): Promise<InventoryType[]> => {
  const { data, error } = await supabase
    .from("vw_inventario_tipos")
    .select("*")
    .order("es_activo", { ascending: false })
    .order("nombre");

  throwIfError(error);
  return ((data ?? []) as InventoryTypeResponse[]).map(mapInventoryType);
};

export const createInventoryType = async (name: string) => {
  const { data, error } = await supabase.rpc("inventario_crear_tipo", {
    p_nombre: name,
  });
  throwIfError(error);
  return data;
};

export const renameInventoryType = async (id: string, name: string) => {
  const { data, error } = await supabase.rpc("inventario_renombrar_tipo", {
    p_tipo_id: id,
    p_nombre: name,
  });
  throwIfError(error);
  return data;
};

export const changeInventoryTypeStatus = async (
  id: string,
  isActive: boolean,
) => {
  const { data, error } = await supabase.rpc(
    "inventario_cambiar_estado_tipo",
    {
      p_tipo_id: id,
      p_es_activo: isActive,
    },
  );
  throwIfError(error);
  return data;
};

export const createInventoryAssetBatch = async (input: BulkAssetInput) => {
  const { data, error } = await supabase.rpc(
    "inventario_crear_lote_bienes",
    {
      p_tipo_bien_id: input.assetTypeId,
      p_descripcion: input.description,
      p_requisicion: {
        clave: input.requisition.displayKey,
        anio: input.requisition.year,
        numero_global: input.requisition.globalNumber,
        correlativo: input.requisition.correlation,
        accion: input.requisition.action,
      },
      p_bienes: input.assets.map((asset) => ({
        numero_inventario: asset.inventoryNumber,
        serie: asset.serialNumber ?? "",
        valor: asset.value,
        responsable_id: asset.responsibleId,
        instalacion_id: asset.facilityId,
      })),
    },
  );
  throwIfError(error);
  return data;
};

export const searchInventoryAssets = async (
  term: string,
  page: number,
  pageSize: number,
): Promise<InventorySearchResult> => {
  const { data, error } = await supabase.rpc("inventario_buscar_bienes", {
    p_termino: term,
    p_pagina: page,
    p_tamano: pageSize,
  });
  throwIfError(error);
  return mapInventorySearch(data as InventorySearchResponse);
};

export const searchInventoryOperationAssets = async (
  context: "vale" | "mantenimiento",
  term: string,
  page: number,
  pageSize: number,
): Promise<InventorySearchResult> => {
  const { data, error } = await supabase.rpc(
    "inventario_buscar_bienes_operacion",
    {
      p_contexto: context,
      p_termino: term,
      p_pagina: page,
      p_tamano: pageSize,
    },
  );
  throwIfError(error);
  return mapInventorySearch(data as InventorySearchResponse);
};

export const getInventoryAssetDetail = async (
  id: string,
): Promise<InventoryAssetDetail> => {
  const { data, error } = await supabase.rpc(
    "inventario_obtener_detalle_bien",
    { p_bien_id: id },
  );
  throwIfError(error);
  return mapInventoryAssetDetail(data as InventoryAssetDetailResponse);
};

export const getInventorySummary = async (): Promise<InventorySummary> => {
  const { data, error } = await supabase.rpc("inventario_obtener_resumen");
  throwIfError(error);
  return mapInventorySummary(data as InventorySummaryResponse);
};

export const getInventoryVouchers = async (
  page: number,
  pageSize: number,
): Promise<InventoryVoucherPage> => {
  const safePage = Math.max(page, 1);
  const safePageSize = Math.min(Math.max(pageSize, 1), 100);
  const from = (safePage - 1) * safePageSize;
  const { data, error, count } = await supabase
    .from("vw_inventario_vales")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + safePageSize - 1);
  throwIfError(error);
  return {
    items: ((data ?? []) as InventoryVoucherResponse[]).map(mapInventoryVoucher),
    total: count ?? 0,
    page: safePage,
    pageSize: safePageSize,
  };
};

export const getInventoryVoucherDetail = async (
  id: string,
): Promise<InventoryVoucherDetail> => {
  const { data, error } = await supabase.rpc("inventario_obtener_vale", {
    p_vale_id: id,
  });
  throwIfError(error);
  return mapInventoryVoucherDetail(data as InventoryVoucherDetailResponse);
};

export const createInventoryVoucher = async (input: InventoryVoucherInput) => {
  const { data, error } = await supabase.rpc("inventario_crear_vale", {
    p_destino_responsable_id: input.destinationResponsibleId,
    p_destino_instalacion_id: input.destinationFacilityId,
    p_bienes: input.assetIds,
  });
  throwIfError(error);
  return data;
};

export const updateInventoryVoucher = async (
  id: string,
  input: InventoryVoucherInput,
) => {
  const { data, error } = await supabase.rpc("inventario_editar_vale", {
    p_vale_id: id,
    p_destino_responsable_id: input.destinationResponsibleId,
    p_destino_instalacion_id: input.destinationFacilityId,
    p_bienes: input.assetIds,
  });
  throwIfError(error);
  return data;
};

export const confirmInventoryVoucher = async (id: string, date: string) => {
  const { data, error } = await supabase.rpc("inventario_confirmar_vale", {
    p_vale_id: id,
    p_fecha_traslado: date,
  });
  throwIfError(error);
  return data;
};

export const updateInventoryVoucherDocumentation = async (
  input: InventoryVoucherDocumentationInput,
) => {
  const { data, error } = await supabase.rpc(
    "inventario_actualizar_documentacion_vale",
    {
      p_vale_id: input.voucherId,
      p_fecha_envio_digital: input.digitalSentDate,
      p_fecha_recepcion_fisica: input.physicalReceiptDate,
      p_fecha_entrega_compras: input.purchasesDeliveryDate,
      p_enlace_onedrive: input.documentUrl,
    },
  );
  throwIfError(error);
  return data;
};

export const closeInventoryVoucher = async (id: string) => {
  const { data, error } = await supabase.rpc("inventario_cerrar_vale", {
    p_vale_id: id,
  });
  throwIfError(error);
  return data;
};

export const cancelInventoryVoucher = async (id: string) => {
  const { data, error } = await supabase.rpc("inventario_anular_vale", {
    p_vale_id: id,
  });
  throwIfError(error);
  return data;
};

export const getInventoryMaintenance = async (): Promise<
  InventoryMaintenance[]
> => {
  const { data, error } = await supabase
    .from("vw_inventario_mantenimientos")
    .select("*")
    .order("fecha_realizada", { ascending: false });
  throwIfError(error);
  return ((data ?? []) as InventoryMaintenanceResponse[]).map(
    mapInventoryMaintenance,
  );
};

export const saveInventoryMaintenance = async (
  input: InventoryMaintenanceInput,
) => {
  const { data, error } = await supabase.rpc(
    "inventario_guardar_mantenimiento",
    {
      p_bien_id: input.assetId,
      p_tipo: input.type,
      p_fecha_realizada: input.performedDate,
      p_descripcion: input.description,
      p_proveedor_taller: input.provider,
      p_costo: input.cost,
      p_observaciones: input.notes,
      p_evidencia_url: input.evidenceUrl,
      p_mantenimiento_id: input.id ?? null,
    },
  );
  throwIfError(error);
  return data;
};

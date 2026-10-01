import type {
  BulkAssetInput,
  InventoryAssetDraft,
  InventoryAssetDraftConfirmation,
  InventoryAssetDraftInput,
  InventoryAssetDraftSummary,
  InventoryAssetUpdateInput,
  InventoryAssetDetail,
  InventoryMaintenance,
  InventoryMaintenanceInput,
  InventoryMaintenanceBatchInput,
  InventorySearchResult,
  InventorySummary,
  InventoryType,
  InventoryVoucherDetail,
  InventoryVoucherDocumentationInput,
  InventoryVoucherFilters,
  InventoryVoucherInput,
  InventoryVoucherPage,
  InventoryVoucherRecipient,
  InventoryVoucherEmailContact,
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
import { FunctionsHttpError } from "@supabase/supabase-js";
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

const throwIfError = (error: {
  code?: string;
  details?: string | null;
  message: string;
} | null) => {
  if (!error) return;
  if (
    error.code === "23505" &&
    [error.message, error.details ?? ""].some((value) =>
      value.includes("bienes_numero_inventario"),
    )
  ) {
    throw new Error(
      "Uno o más números de inventario ya están registrados. Verifique los números ingresados e inténtelo de nuevo.",
    );
  }
  if (
    error.message.includes("inventario_guardar_borrador_alta") &&
    error.message.includes("schema cache")
  ) {
    throw new Error(
      "La base de datos aún no tiene instalada la migración de borradores de Inventarios.",
    );
  }
  throw new Error(error.message);
};

const isMissingRpcSignature = (error: { code?: string; message: string } | null) =>
  error?.code === "PGRST202" ||
  error?.message.includes("Could not find the function") === true;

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
      p_marca: input.brand ?? "",
      p_modelo: input.model ?? "",
      p_es_fungible: input.isFungible,
      p_requisicion: {
        metodo_compra: input.purchaseMethod,
        requisicion: input.requisition ? {
          clave: input.requisition.displayKey,
          anio: input.requisition.year,
          numero_global: input.requisition.globalNumber,
          correlativo: input.requisition.correlation,
          accion: input.requisition.action,
        } : null,
        vale_compra: input.purchaseVoucher ? {
          anio: input.purchaseVoucher.year,
          numero: input.purchaseVoucher.number,
          accion: input.purchaseVoucher.action,
        } : null,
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

export const getInventoryAssetDrafts = async (): Promise<
  InventoryAssetDraftSummary[]
> => {
  const { data, error } = await supabase.rpc(
    "inventario_listar_borradores_alta",
  );
  throwIfError(error);
  return (data ?? []) as unknown as InventoryAssetDraftSummary[];
};

export const getInventoryAssetDraft = async (
  id: string,
): Promise<InventoryAssetDraft> => {
  const { data, error } = await supabase.rpc(
    "inventario_obtener_borrador_alta",
    { p_borrador_id: id },
  );
  throwIfError(error);
  return data as unknown as InventoryAssetDraft;
};

export const saveInventoryAssetDraft = async (input: {
  id?: string;
  version?: number;
  data: InventoryAssetDraftInput;
}): Promise<InventoryAssetDraft> => {
  const { data, error } = await supabase.rpc(
    "inventario_guardar_borrador_alta",
    {
      p_borrador_id: input.id ?? null,
      p_version: input.version ?? null,
      p_datos: input.data,
    },
  );
  throwIfError(error);
  return data as unknown as InventoryAssetDraft;
};

export const confirmInventoryAssetDraft = async (input: {
  id: string;
  version: number;
}): Promise<InventoryAssetDraftConfirmation> => {
  const { data, error } = await supabase.rpc(
    "inventario_confirmar_borrador_alta",
    { p_borrador_id: input.id, p_version: input.version },
  );
  throwIfError(error);
  return data as unknown as InventoryAssetDraftConfirmation;
};

export const discardInventoryAssetDraft = async (input: {
  id: string;
  version: number;
}) => {
  const { data, error } = await supabase.rpc(
    "inventario_descartar_borrador_alta",
    { p_borrador_id: input.id, p_version: input.version },
  );
  throwIfError(error);
  return data;
};

export const searchInventoryAssets = async (
  term: string,
  hasNoResponsible: boolean,
  page: number,
  pageSize: number,
): Promise<InventorySearchResult> => {
  const current = await supabase.rpc("inventario_buscar_bienes", {
    p_termino: term,
    p_sin_responsable: hasNoResponsible,
    p_pagina: page,
    p_tamano: pageSize,
  });
  if (!isMissingRpcSignature(current.error)) {
    throwIfError(current.error);
    return mapInventorySearch(current.data as InventorySearchResponse);
  }

  const legacy = await supabase.rpc("inventario_buscar_bienes", {
    p_termino: term,
    p_pagina: page,
    p_tamano: pageSize,
  });
  throwIfError(legacy.error);
  const result = mapInventorySearch(legacy.data as InventorySearchResponse);
  if (!hasNoResponsible) return result;

  const legacyPageSize = 100;
  const pageCount = Math.ceil(result.total / legacyPageSize);
  const pages = await Promise.all(
    Array.from({ length: pageCount }, (_, index) =>
      supabase.rpc("inventario_buscar_bienes", {
        p_termino: term,
        p_pagina: index + 1,
        p_tamano: legacyPageSize,
      }),
    ),
  );
  const failedPage = pages.find((response) => response.error);
  if (failedPage?.error) throwIfError(failedPage.error);
  const allUnassigned = pages
    .flatMap((response) =>
      mapInventorySearch(response.data as InventorySearchResponse).items,
    )
    .filter((asset) => asset.responsibleId === null);
  const safePage = Math.max(page, 1);
  const safePageSize = Math.min(Math.max(pageSize, 1), 100);
  return {
    items: allUnassigned.slice(
      (safePage - 1) * safePageSize,
      safePage * safePageSize,
    ),
    total: allUnassigned.length,
    page: safePage,
    pageSize: safePageSize,
  };
};

export const searchInventoryOperationAssets = async (
  context: "vale" | "mantenimiento",
  responsibleId: string | undefined,
  facilityId: string | undefined,
  assetTypeId: string | undefined,
  term: string,
  page: number,
  pageSize: number,
): Promise<InventorySearchResult> => {
  const current = await supabase.rpc(
    "inventario_buscar_bienes_operacion",
    {
      p_contexto: context,
      p_responsable_id: responsibleId ?? null,
      p_instalacion_id: facilityId ?? null,
      p_tipo_bien_id: assetTypeId ?? null,
      p_termino: term,
      p_pagina: page,
      p_tamano: pageSize,
    },
  );
  if (!isMissingRpcSignature(current.error)) {
    throwIfError(current.error);
    return mapInventorySearch(current.data as InventorySearchResponse);
  }

  // La versión actualmente desplegada de la RPC no recibe los filtros de
  // responsable, instalación ni tipo. Primero se consulta su primera página
  // para conocer el total y después se filtra toda la colección localmente.
  // Esto evita que un emisor cuyos bienes no estén entre los primeros 100
  // registros aparezca sin bienes mientras se despliega la migración correctiva.
  const legacyFirst = await supabase.rpc("inventario_buscar_bienes_operacion", {
    p_contexto: context,
    p_termino: term,
    p_pagina: 1,
    p_tamano: 100,
  });
  throwIfError(legacyFirst.error);
  const firstResult = mapInventorySearch(
    legacyFirst.data as InventorySearchResponse,
  );
  const legacyPageSize = 100;
  const pageCount = Math.ceil(firstResult.total / legacyPageSize);
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(pageCount - 1, 0) }, (_, index) =>
      supabase.rpc("inventario_buscar_bienes_operacion", {
        p_contexto: context,
        p_termino: term,
        p_pagina: index + 2,
        p_tamano: legacyPageSize,
      }),
    ),
  );
  const failedPage = remainingPages.find((response) => response.error);
  if (failedPage?.error) throwIfError(failedPage.error);

  const matchingItems = [firstResult, ...remainingPages.map((response) =>
    mapInventorySearch(response.data as InventorySearchResponse),
  )]
    .flatMap((result) => result.items)
    .filter(
      (asset) =>
        (!responsibleId || asset.responsibleId === responsibleId) &&
        (!facilityId || asset.facilityId === facilityId) &&
        (!assetTypeId || asset.assetTypeId === assetTypeId),
    );
  const safePage = Math.max(page, 1);
  const safePageSize = Math.min(Math.max(pageSize, 1), 100);
  return {
    items: matchingItems.slice(
      (safePage - 1) * safePageSize,
      safePage * safePageSize,
    ),
    total: matchingItems.length,
    page: safePage,
    pageSize: safePageSize,
  };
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

export const updateInventoryAsset = async (input: InventoryAssetUpdateInput) => {
  const { data, error } = await supabase.rpc("inventario_editar_bien", {
    p_bien_id: input.id,
    p_datos: {
      numero_inventario: input.inventoryNumber,
      tipo_bien_id: input.assetTypeId,
      descripcion: input.description,
      marca: input.brand ?? null,
      modelo: input.model ?? null,
      serie: input.serialNumber ?? null,
      valor: input.value,
      responsable_id: input.responsibleId,
      instalacion_id: input.facilityId,
      metodo_compra: input.purchaseMethod,
      requisicion: input.requisition
        ? {
            clave: input.requisition.displayKey,
            anio: input.requisition.year,
            numero_global: input.requisition.globalNumber,
            correlativo: input.requisition.correlation,
            accion: input.requisition.action,
          }
        : null,
      vale_compra: input.purchaseVoucher ? {
        anio: input.purchaseVoucher.year,
        numero: input.purchaseVoucher.number,
        accion: input.purchaseVoucher.action,
      } : null,
      es_fungible: input.isFungible,
    },
  });
  throwIfError(error);
  return data;
};

export const getInventorySummary = async (): Promise<InventorySummary> => {
  const { data, error } = await supabase.rpc("inventario_obtener_resumen");
  throwIfError(error);
  return mapInventorySummary(data as InventorySummaryResponse);
};

export const getInventoryVouchers = async (
  page: number,
  pageSize: number,
  filters: InventoryVoucherFilters = {},
): Promise<InventoryVoucherPage> => {
  const safePage = Math.max(page, 1);
  const safePageSize = Math.min(Math.max(pageSize, 1), 100);
  const from = (safePage - 1) * safePageSize;
  let query = supabase
    .from("vw_inventario_vales")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (filters.year) query = query.eq("anio", filters.year);
  if (filters.status) query = query.eq("estado", filters.status);
  if (filters.facilityId) {
    query = query.or(
      `origen_instalacion_id.eq.${filters.facilityId},destino_instalacion_id.eq.${filters.facilityId}`,
    );
  }
  if (filters.term?.trim()) {
    const term = filters.term.trim().replace(/[,%()]/g, "");
    if (term) {
      const voucherNumberFilter = /^\d+$/.test(term)
        ? `,numero.eq.${Number(term)}`
        : "";
      query = query.or(
        `correlativo.ilike.%${term}%,numeros_inventario.ilike.%${term}%${voucherNumberFilter}`,
      );
    }
  }

  const { data, error, count } = await query.range(
    from,
    from + safePageSize - 1,
  );
  throwIfError(error);
  return {
    items: ((data ?? []) as InventoryVoucherResponse[]).map(mapInventoryVoucher),
    total: count ?? 0,
    page: safePage,
    pageSize: safePageSize,
  };
};

export const getInventoryVoucherYears = async (): Promise<number[]> => {
  const { data, error } = await supabase
    .from("vw_inventario_vales")
    .select("anio")
    .order("anio", { ascending: false });
  throwIfError(error);
  return [...new Set((data ?? []).map((item) => item.anio as number))];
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

export const getInventoryVoucherRecipients = async (id: string): Promise<InventoryVoucherRecipient[]> => {
  const { data, error } = await supabase.rpc("inventario_obtener_contactos_vale", { p_vale_id: id });
  throwIfError(error);
  return ((data?.contactos ?? []) as Array<{ colaborador_id: string; nombre: string; correo: string | null; tipo_correo: "institucional" | "personal" | null; es_destino: boolean }>).map((contact) => ({ collaboratorId: contact.colaborador_id, name: contact.nombre, email: contact.correo, emailType: contact.tipo_correo, isDestination: contact.es_destino }));
};

export const getInventoryVoucherEmailContacts = async (): Promise<InventoryVoucherEmailContact[]> => {
  const { data, error } = await supabase
    .from("vw_colaboradores")
    .select("id, nombres, apellidos, correo_institucional:contacto->>correo_institucional, correo_personal:contacto->>correo_personal")
    .eq("es_activo", true)
    .order("nombres")
    .order("apellidos");
  throwIfError(error);
  return (data ?? []).map((contact) => ({
    collaboratorId: contact.id as string,
    name: [contact.nombres, contact.apellidos].filter(Boolean).join(" "),
    institutionalEmail: typeof contact.correo_institucional === "string" && contact.correo_institucional.trim() ? contact.correo_institucional.trim() : null,
    personalEmail: typeof contact.correo_personal === "string" && contact.correo_personal.trim() ? contact.correo_personal.trim() : null,
  }));
};

export const sendInventoryVoucherEmail = async (input: { voucherId: string; to: string[]; cc: string[]; pdfBase64: string; fileName: string; idempotencyKey: string }) => {
  const { data, error } = await supabase.functions.invoke("enviar-vale-inventario", { body: { ...input, mimeType: "application/pdf" } });
  if (error instanceof FunctionsHttpError) {
    let response: { error?: unknown; deliveryAccepted?: unknown } | undefined;
    try {
      response = await error.context.json() as { error?: unknown; deliveryAccepted?: unknown };
    } catch { /* La respuesta del relay no siempre contiene JSON. */ }
    if (typeof response?.error === "string" && response.error.trim()) {
      const prefix = response.deliveryAccepted === true
        ? "El correo fue aceptado, pero no se pudo registrar el traslado: "
        : "";
      throw new Error(`${prefix}${response.error}`);
    }
  }
  if (error) throw new Error(error.message);
  if (!data?.ok) throw new Error(data?.error ?? "No fue posible enviar el vale.");
  return data as { ok: true; transferDate: string };
};

export const createInventoryVoucher = async (input: InventoryVoucherInput) => {
  const { data, error } = await supabase.rpc("inventario_crear_vale", {
    p_origen_responsable_id: input.sourceResponsibleId,
    p_origen_instalacion_id: input.sourceFacilityId,
    p_destino_responsable_id: input.destinationResponsibleId,
    p_destino_instalacion_id: input.destinationFacilityId,
    p_bienes: input.assetIds,
    p_observaciones: input.observations ?? null,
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
    p_origen_responsable_id: input.sourceResponsibleId,
    p_origen_instalacion_id: input.sourceFacilityId,
    p_destino_responsable_id: input.destinationResponsibleId,
    p_destino_instalacion_id: input.destinationFacilityId,
    p_bienes: input.assetIds,
    p_observaciones: input.observations ?? null,
  });
  throwIfError(error);
  return data;
};

export const updateInventoryVoucherDocumentation = async (
  input: InventoryVoucherDocumentationInput,
) => {
  const { data, error } = await supabase.rpc(
    "inventario_actualizar_hito_vale",
    {
      p_vale_id: input.voucherId,
      p_hito: input.milestone,
      p_fecha: input.date ?? null,
      p_enlace_onedrive: input.documentUrl ?? null,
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

export const cancelInventoryVoucher = async (id: string, reason: string) => {
  const { data, error } = await supabase.rpc("inventario_anular_vale", {
    p_vale_id: id,
    p_motivo: reason,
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

export const getInventoryMaintenanceAssetTypes = async (facilityId: string) => {
  const { data, error } = await supabase.rpc(
    "inventario_obtener_tipos_bien_mantenimiento",
    { p_instalacion_id: facilityId },
  );
  throwIfError(error);
  return (data ?? []) as Array<{ id: string; nombre: string }>;
};

export const saveInventoryMaintenanceBatch = async (
  input: InventoryMaintenanceBatchInput,
) => {
  const { data, error } = await supabase.rpc(
    "inventario_guardar_mantenimientos_lote",
    {
      p_bienes: input.assetIds,
      p_instalacion_id: input.facilityId,
      p_tipo_bien_id: input.assetTypeId,
      p_tipo: input.type,
      p_fecha_realizada: input.performedDate,
      p_descripcion: input.description,
      p_proveedor_taller: input.provider,
      p_costo: input.cost,
      p_observaciones: input.notes,
      p_evidencia_url: input.evidenceUrl,
    },
  );
  throwIfError(error);
  return data as { cantidad: number };
};

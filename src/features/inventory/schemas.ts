import { z } from "zod";

export const normalizeInventoryNumber = (value: string) =>
  value.replace(/\s+/g, "").toLocaleLowerCase("es");

const isMoney = (value: string) => /^\d+(?:\.\d{1,2})?$/.test(value);

export const isAllowedDocumentUrl = (value: string) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLocaleLowerCase("en");

    return (
      url.protocol === "https:" &&
      url.username === "" &&
      url.password === "" &&
      url.port === "" &&
      (host === "1drv.ms" ||
        host === "onedrive.live.com" ||
        host === "sharepoint.com" ||
        host.endsWith(".sharepoint.com"))
    );
  } catch {
    return false;
  }
};

const requiredText = z.string().trim().min(1, "Este campo es obligatorio");
const uuid = z.string().uuid("Seleccione una opción válida");
const optionalDocumentUrl = z
  .string()
  .trim()
  .refine((value) => value === "" || isAllowedDocumentUrl(value), {
    message: "Use un enlace HTTPS de OneDrive o SharePoint",
  });

export const inventoryTypeSchema = z.object({
  name: requiredText,
});

export const bulkAssetRowSchema = z.object({
  inventoryNumber: requiredText,
  serialNumber: z.string().trim(),
  value: z
    .string()
    .trim()
    .refine(isMoney, "Ingrese un valor no negativo con máximo dos decimales"),
  responsibleId: uuid,
  facilityId: uuid,
});

export const bulkAssetSchema = z
  .object({
    purchaseMethod: z.enum(["requisition", "voucher"]),
    requisitionKey: z.string(),
    purchaseVoucherKey: z.string(),
    assetTypeId: uuid,
    description: requiredText,
    brand: z.string().trim(),
    model: z.string().trim(),
    isFungible: z.boolean(),
    quantity: z.number().int().min(1).max(100),
    assets: z.array(bulkAssetRowSchema).min(1),
  })
  .superRefine((value, context) => {
    if (value.purchaseMethod === "requisition" && !value.requisitionKey.trim()) {
      context.addIssue({ code: "custom", path: ["requisitionKey"], message: "Seleccione una requisición" });
    }
    if (value.purchaseMethod === "voucher" && !value.purchaseVoucherKey.trim()) {
      context.addIssue({ code: "custom", path: ["purchaseVoucherKey"], message: "Seleccione un vale de compra" });
    }
    if (value.assets.length !== value.quantity) {
      context.addIssue({
        code: "custom",
        path: ["assets"],
        message: "La cantidad debe coincidir con las filas del lote",
      });
    }

    const normalized = value.assets.map((asset) =>
      normalizeInventoryNumber(asset.inventoryNumber),
    );
    if (new Set(normalized).size !== normalized.length) {
      context.addIssue({
        code: "custom",
        path: ["assets"],
        message: "El lote contiene números de inventario repetidos",
      });
    }
  });

export const bulkAssetDraftSchema = z.object({
  purchaseMethod: z.enum(["requisition", "voucher"]),
  requisitionKey: z.string(),
  purchaseVoucherKey: z.string(),
  assetTypeId: z.string(),
  description: z.string(),
  brand: z.string(),
  model: z.string(),
  isFungible: z.boolean(),
  quantity: z.number().int().min(1, "Ingrese al menos un bien").max(100),
  assets: z
    .array(
      z.object({
        inventoryNumber: z.string(),
        serialNumber: z.string(),
        value: z.string(),
        responsibleId: z.string(),
        facilityId: z.string(),
      }),
    )
    .min(1)
    .max(100),
});

export const inventoryVoucherSchema = z
  .object({
    sourceResponsibleId: uuid,
    sourceFacilityId: uuid,
    destinationResponsibleId: uuid,
    destinationFacilityId: uuid,
    observations: z.string().trim(),
    assetIds: z.array(uuid).min(1, "Seleccione al menos un bien").refine(
      (ids) => new Set(ids).size === ids.length,
      "Un bien no puede repetirse",
    ),
  })
  .refine(
    (value) =>
      value.sourceResponsibleId !== value.destinationResponsibleId,
    {
      path: ["destinationResponsibleId"],
      message: "El receptor debe ser distinto del emisor",
    },
  );

export const inventoryDocumentationSchema = z
  .object({
    physicalReceiptDate: z.string(),
    inventoryDeliveryDate: z.string(),
    documentUrl: optionalDocumentUrl,
  })
  .superRefine((value, context) => {
    if (value.inventoryDeliveryDate && !value.physicalReceiptDate) {
      context.addIssue({
        code: "custom",
        path: ["inventoryDeliveryDate"],
        message: "Primero registre la recepción física",
      });
    }
    if (
      value.physicalReceiptDate &&
      value.inventoryDeliveryDate &&
      value.inventoryDeliveryDate < value.physicalReceiptDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["inventoryDeliveryDate"],
        message: "La entrega no puede ser anterior a la recepción",
      });
    }
    if (
      value.documentUrl &&
      (!value.physicalReceiptDate || !value.inventoryDeliveryDate)
    ) {
      context.addIssue({
        code: "custom",
        path: ["documentUrl"],
        message: "Primero registre recepción física y entrega a Inventario",
      });
    }
  });

export const inventoryMaintenanceSchema = z.object({
  assetId: uuid,
  type: z.enum(["mantenimiento", "reparacion"]),
  performedDate: z
    .string()
    .min(1, "Ingrese la fecha realizada")
    .refine(
      (value) => value <= new Date().toLocaleDateString("en-CA"),
      "La fecha no puede ser futura",
    ),
  description: requiredText,
  provider: requiredText,
  cost: z
    .string()
    .trim()
    .refine((value) => value === "" || isMoney(value), {
      message: "Ingrese un costo no negativo con máximo dos decimales",
    }),
  notes: z.string().trim(),
  evidenceUrl: optionalDocumentUrl,
});

export const inventoryAssetUpdateSchema = z.object({
  inventoryNumber: requiredText,
  assetTypeId: uuid,
  description: requiredText,
  brand: z.string().trim(),
  model: z.string().trim(),
  serialNumber: z.string().trim(),
  value: z.string().trim().refine(isMoney, "Ingrese un valor válido"),
  responsibleId: uuid,
  facilityId: uuid,
  purchaseMethod: z.enum(["requisition", "voucher"]),
  requisitionKey: z.string().trim(),
  purchaseVoucherKey: z.string().trim(),
  isFungible: z.boolean(),
});

export type BulkAssetFormValues = z.infer<typeof bulkAssetSchema>;
export type InventoryVoucherFormValues = z.infer<
  typeof inventoryVoucherSchema
>;
export type InventoryDocumentationFormValues = z.infer<
  typeof inventoryDocumentationSchema
>;
export type InventoryMaintenanceFormValues = z.infer<
  typeof inventoryMaintenanceSchema
>;
export type InventoryAssetUpdateFormValues = z.infer<
  typeof inventoryAssetUpdateSchema
>;

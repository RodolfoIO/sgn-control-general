import { useEffect, useMemo, useState } from "react";
import {
  type FieldPath,
  useFieldArray,
  useForm,
  useWatch,
} from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  bulkAssetSchema,
  bulkAssetDraftSchema,
  type BulkAssetFormValues,
} from "@/features/inventory/schemas";
import type { InventoryAssetDraftInput } from "@/interfaces/inventory/inventory.interface";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { usePurchaseVouchersQuery } from "@/queries/useValesQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import {
  useCreateInventoryAssetBatchMutation,
  useConfirmInventoryAssetDraftMutation,
  useInventoryAssetDraftQuery,
  useInventoryTypesQuery,
  useSaveInventoryAssetDraftMutation,
} from "@/queries/inventory/useInventoryQuery";
import { getSelectableInventoryFacilities } from "@/features/inventory/facilityScope";
import { useAuthStore } from "@/store/auth.store";

const emptyRow = {
  inventoryNumber: "",
  serialNumber: "",
  value: "",
  responsibleId: "",
  facilityId: "",
};

interface BulkAssetsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draftId?: string;
}

export const BulkAssetsDialog = ({
  open,
  onOpenChange,
  draftId,
}: BulkAssetsDialogProps) => {
  const typesQuery = useInventoryTypesQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const requisitionsQuery = useRequisicionesQuery([]);
  const purchaseVouchersQuery = usePurchaseVouchersQuery();
  const createBatch = useCreateInventoryAssetBatchMutation();
  const saveDraft = useSaveInventoryAssetDraftMutation();
  const confirmDraft = useConfirmInventoryAssetDraftMutation();
  const draftQuery = useInventoryAssetDraftQuery(open ? draftId : undefined);
  const user = useAuthStore((state) => state.user);
  const [purchaseYear, setPurchaseYear] = useState(() => String(new Date().getFullYear()));

  const form = useForm<BulkAssetFormValues>({
    defaultValues: {
      purchaseMethod: "requisition",
      requisitionKey: "",
      purchaseVoucherKey: "",
      assetTypeId: "",
      description: "",
      brand: "",
      model: "",
      isFungible: false,
      quantity: 1,
      assets: [{ ...emptyRow }],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "assets",
  });
  const quantity = useWatch({ control: form.control, name: "quantity" });
  const purchaseMethod = useWatch({ control: form.control, name: "purchaseMethod" });

  useEffect(() => {
    const target = Number(quantity);
    if (!Number.isInteger(target) || target < 1 || target > 100) return;
    if (fields.length < target) {
      append(
        Array.from({ length: target - fields.length }, () => ({
          ...emptyRow,
        })),
      );
    } else if (fields.length > target) {
      remove(
        Array.from(
          { length: fields.length - target },
          (_, index) => fields.length - 1 - index,
        ),
      );
    }
  }, [append, fields.length, quantity, remove]);

  const activeTypesBase = (typesQuery.data ?? []).filter((type) => type.isActive);
  const draftType = (typesQuery.data ?? []).find(
    (type) => type.id === draftQuery.data?.data.assetTypeId,
  );
  const activeTypes =
    draftType && !activeTypesBase.some((type) => type.id === draftType.id)
      ? [...activeTypesBase, draftType]
      : activeTypesBase;
  const allFacilities = facilitiesQuery.data ?? [];
  const selectableFacilities = getSelectableInventoryFacilities(
    allFacilities,
    user,
  );
  const draftFacilityIds = new Set(
    (draftQuery.data?.data.assets ?? []).map((asset) => asset.facilityId),
  );
  const activeFacilities = [
    ...selectableFacilities,
    ...allFacilities.filter(
      (facility) =>
        draftFacilityIds.has(facility.id) &&
        !selectableFacilities.some((item) => item.id === facility.id),
    ),
  ];
  const activeCollaboratorsBase = (collaboratorsQuery.data ?? []).filter(
    (collaborator) => collaborator.es_activo,
  );
  const draftResponsibleIds = new Set(
    (draftQuery.data?.data.assets ?? []).map((asset) => asset.responsibleId),
  );
  const activeCollaborators = [
    ...activeCollaboratorsBase,
    ...(collaboratorsQuery.data ?? []).filter(
      (collaborator) =>
        draftResponsibleIds.has(collaborator.id) &&
        !activeCollaboratorsBase.some((item) => item.id === collaborator.id),
    ),
  ];
  const requisitions = useMemo(
    () => requisitionsQuery.data ?? [],
    [requisitionsQuery.data],
  );
  const requisitionByKey = useMemo(
    () =>
      new Map(
        requisitions.map((requisition) => [
          requisition.correlativo ??
            `${requisition.noGlobal}-${requisition.anio}`,
          requisition,
        ]),
      ),
    [requisitions],
  );
  const purchaseVoucherByKey = useMemo(
    () => new Map((purchaseVouchersQuery.data ?? []).map((voucher) => [voucher.displayKey, voucher])),
    [purchaseVouchersQuery.data],
  );
  const availablePurchaseYears = useMemo(() => [...new Set([
    new Date().getFullYear(),
    ...requisitions.map((item) => item.anio),
    ...(purchaseVouchersQuery.data ?? []).map((item) => item.year),
  ])].sort((a, b) => b - a), [purchaseVouchersQuery.data, requisitions]);
  const visibleRequisitions = purchaseYear ? requisitions.filter((item) => String(item.anio) === purchaseYear) : requisitions;
  const visiblePurchaseVouchers = (purchaseVouchersQuery.data ?? []).filter((item) => !purchaseYear || String(item.year) === purchaseYear);

  useEffect(() => {
    if (!open) return;
    if (!draftId) {
      form.reset({
        purchaseMethod: "requisition",
        requisitionKey: "",
        purchaseVoucherKey: "",
        assetTypeId: "",
        description: "",
        brand: "",
        model: "",
        isFungible: false,
        quantity: 1,
        assets: [{ ...emptyRow }],
      });
      return;
    }
    if (!draftQuery.data) return;

    const data = draftQuery.data.data;
    const assets = data.assets.length > 0 ? data.assets : [{ ...emptyRow }];
    form.reset({
      purchaseMethod: data.purchaseMethod ?? "requisition",
      requisitionKey: data.requisition?.displayKey ?? "",
      purchaseVoucherKey: data.purchaseVoucher?.displayKey ?? "",
      assetTypeId: data.assetTypeId ?? "",
      description: data.description ?? "",
      brand: data.brand ?? "",
      model: data.model ?? "",
      isFungible: data.isFungible ?? false,
      quantity: assets.length,
      assets,
    });
  }, [draftId, draftQuery.data, form, open]);

  const applyValidationErrors = (
    result: ReturnType<typeof bulkAssetSchema.safeParse>,
  ) => {
    if (result.success) return;
    result.error.issues.forEach((issue) => {
      const path = issue.path.join(".") as FieldPath<BulkAssetFormValues>;
      form.setError(path, { message: issue.message });
    });
  };

  const getRequisitionSnapshot = (key: string) => {
    const requisition = requisitionByKey.get(key);
    if (requisition) {
      return {
        displayKey: key,
        year: requisition.anio,
        globalNumber: requisition.noGlobal,
        correlation: requisition.correlativo,
        action: requisition.accion,
      };
    }
    if (draftQuery.data?.data.requisition?.displayKey === key) {
      return draftQuery.data.data.requisition;
    }
    return null;
  };

  const toDraftInput = (
    values: BulkAssetFormValues,
  ): InventoryAssetDraftInput => ({
    purchaseMethod: values.purchaseMethod,
    requisition: values.purchaseMethod === "requisition" ? getRequisitionSnapshot(values.requisitionKey) : null,
    purchaseVoucher: values.purchaseMethod === "voucher" ? purchaseVoucherByKey.get(values.purchaseVoucherKey) ?? draftQuery.data?.data.purchaseVoucher ?? null : null,
    assetTypeId: values.assetTypeId,
    description: values.description,
    brand: values.brand,
    model: values.model,
    isFungible: values.isFungible,
    quantity: values.assets.length,
    assets: values.assets,
  });

  const closeAfterSave = () => {
    form.reset(form.getValues());
    onOpenChange(false);
  };

  const handleSaveDraft = async () => {
    form.clearErrors();
    const result = bulkAssetDraftSchema.safeParse(form.getValues());
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        form.setError(issue.path.join(".") as FieldPath<BulkAssetFormValues>, {
          message: issue.message,
        });
      });
      return;
    }

    try {
      await saveDraft.mutateAsync({
        id: draftQuery.data?.id,
        version: draftQuery.data?.version,
        data: toDraftInput(result.data),
      });
      toast.success(draftId ? "Borrador actualizado" : "Borrador guardado");
      closeAfterSave();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo guardar el borrador",
      );
    }
  };

  const handleConfirm = async () => {
    form.clearErrors();
    const result = bulkAssetSchema.safeParse(form.getValues());
    if (!result.success) {
      applyValidationErrors(result);
      toast.error("Complete los campos obligatorios antes de confirmar");
      return;
    }

    const selectedRequisition = result.data.purchaseMethod === "requisition" ? getRequisitionSnapshot(result.data.requisitionKey) : null;
    const purchaseVoucher = result.data.purchaseMethod === "voucher" ? purchaseVoucherByKey.get(result.data.purchaseVoucherKey) ?? draftQuery.data?.data.purchaseVoucher ?? null : null;
    if (result.data.purchaseMethod === "requisition" && (!selectedRequisition?.displayKey || selectedRequisition.year === undefined || selectedRequisition.globalNumber === undefined || !selectedRequisition.action)) {
      form.setError("requisitionKey", { message: "Seleccione una requisición válida" });
      return;
    }
    const requisition = selectedRequisition ? {
      displayKey: selectedRequisition.displayKey!,
      year: selectedRequisition.year!,
      globalNumber: selectedRequisition.globalNumber!,
      correlation: selectedRequisition.correlation ?? null,
      action: selectedRequisition.action!,
    } : null;
    if (result.data.purchaseMethod === "voucher" && (!purchaseVoucher?.displayKey || !purchaseVoucher.action)) {
      form.setError("purchaseVoucherKey", { message: "Seleccione un vale de compra válido" });
      return;
    }

    try {
      if (draftQuery.data) {
        const saved = await saveDraft.mutateAsync({
          id: draftQuery.data.id,
          version: draftQuery.data.version,
          data: toDraftInput(result.data),
        });
        const confirmed = await confirmDraft.mutateAsync({
          id: saved.id,
          version: saved.version,
        });
        toast.success(`Se confirmaron ${confirmed.assetCount} bienes`);
      } else {
        await createBatch.mutateAsync({
          assetTypeId: result.data.assetTypeId,
          description: result.data.description,
          brand: result.data.brand || undefined,
          model: result.data.model || undefined,
          isFungible: result.data.isFungible,
          purchaseMethod: result.data.purchaseMethod,
          requisition,
          purchaseVoucher,
          assets: result.data.assets.map((asset) => ({
            inventoryNumber: asset.inventoryNumber,
            serialNumber: asset.serialNumber || undefined,
            value: Number(asset.value),
            responsibleId: asset.responsibleId,
            facilityId: asset.facilityId,
          })),
        });
        toast.success(`Se registraron ${result.data.assets.length} bienes`);
      }
      closeAfterSave();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo confirmar el alta",
      );
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && form.formState.isDirty) {
      const shouldClose = window.confirm(
        "Hay cambios sin guardar. ¿Desea cerrar el formulario?",
      );
      if (!shouldClose) return;
    }
    if (!nextOpen) form.reset();
    onOpenChange(nextOpen);
  };

  const isPending =
    createBatch.isPending || saveDraft.isPending || confirmDraft.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto p-4 sm:w-[calc(100vw-3rem)] sm:max-w-[calc(100vw-3rem)] sm:p-6 xl:max-w-7xl">
        <DialogHeader>
          <DialogTitle>Alta masiva de bienes</DialogTitle>
          <DialogDescription>
            Los datos comunes se aplican a todo el lote; cada fila conserva su
            inventario, serie, valor, responsable e instalación.
          </DialogDescription>
        </DialogHeader>
        {draftId && draftQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Cargando borrador...
          </p>
        ) : (
        <form className="space-y-8" onSubmit={(event) => event.preventDefault()}>
          <section className="space-y-5 rounded-xl border bg-muted/20 p-4 sm:p-6">
            <div>
              <h3 className="font-medium">Datos comunes del lote</h3>
              <p className="text-sm text-muted-foreground">
                Esta información se guardará en todos los bienes que agregues.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Año de compra">
                <select aria-label="Filtrar compras por año" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={purchaseYear} onChange={(event) => {
                  setPurchaseYear(event.target.value);
                  if (purchaseMethod === "requisition") form.setValue("requisitionKey", "");
                  else form.setValue("purchaseVoucherKey", "");
                }}>
                  <option value="">Todos los años</option>
                  {availablePurchaseYears.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </Field>
              <Field label="Método de compra" error={undefined}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("purchaseMethod")}>
                  <option value="requisition">Requisición</option>
                  <option value="voucher">Vale de compra</option>
                </select>
              </Field>
              {purchaseMethod === "requisition" ? <Field label="Requisición" error={form.formState.errors.requisitionKey?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("requisitionKey")}>
                  <option value="">Seleccione</option>
                  {draftQuery.data?.data.requisition?.displayKey &&
                    !requisitionByKey.has(
                      draftQuery.data.data.requisition.displayKey,
                    ) && (
                      <option value={draftQuery.data.data.requisition.displayKey}>
                        {draftQuery.data.data.requisition.displayKey} · No disponible
                      </option>
                    )}
                  {visibleRequisitions.map((requisition) => {
                    const key = requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`;
                    return <option key={key} value={key}>{key} · {requisition.solicitante}</option>;
                  })}
                </select>
              </Field> : <Field label="Vale de compra" error={form.formState.errors.purchaseVoucherKey?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("purchaseVoucherKey")}>
                  <option value="">Seleccione</option>
                  {draftQuery.data?.data.purchaseVoucher?.displayKey && !purchaseVoucherByKey.has(draftQuery.data.data.purchaseVoucher.displayKey) && <option value={draftQuery.data.data.purchaseVoucher.displayKey}>Vale {draftQuery.data.data.purchaseVoucher.displayKey} · {draftQuery.data.data.purchaseVoucher.applicant || "Solicitante no disponible"}</option>}
                  {visiblePurchaseVouchers.map((voucher) => <option key={voucher.displayKey} value={voucher.displayKey}>Vale {voucher.number}-{voucher.year} · {voucher.applicant || "Solicitante no disponible"}</option>)}
                </select>
              </Field>}
              <Field label="Tipo" error={form.formState.errors.assetTypeId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("assetTypeId")}>
                  <option value="">Seleccione</option>
                  {activeTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
              </Field>
              <Field label="Marca (opcional)" error={form.formState.errors.brand?.message}>
                <Input placeholder="Ej. Dell" {...form.register("brand")} />
              </Field>
              <Field label="Modelo (opcional)" error={form.formState.errors.model?.message}>
                <Input placeholder="Ej. Latitude 5550" {...form.register("model")} />
              </Field>
              <Field label="Cantidad" error={form.formState.errors.quantity?.message}>
                <Input type="number" min={1} max={100} {...form.register("quantity", { valueAsNumber: true })} />
              </Field>
              <label className="flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm xl:col-span-1">
                <input type="checkbox" {...form.register("isFungible")} />
                Bien fungible
              </label>
            </div>
            <Field label="Descripción común" error={form.formState.errors.description?.message}>
              <Textarea
                className="min-h-28 resize-y"
                placeholder="Describe las características generales de los bienes"
                {...form.register("description")}
              />
            </Field>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">Datos individuales</h3>
                <p className="text-sm text-muted-foreground">
                  Completa la identificación, valor y asignación de cada bien.
                </p>
              </div>
              {form.formState.errors.assets?.root?.message && (
                <p className="text-sm text-destructive">{form.formState.errors.assets.root.message}</p>
              )}
            </div>
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-4 rounded-xl border p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-5">
                <Field label={`Inventario ${index + 1}`} error={form.formState.errors.assets?.[index]?.inventoryNumber?.message}>
                  <Input {...form.register(`assets.${index}.inventoryNumber`)} />
                </Field>
                <Field label="Serie (opcional)" error={form.formState.errors.assets?.[index]?.serialNumber?.message}>
                  <Input {...form.register(`assets.${index}.serialNumber`)} />
                </Field>
                <Field label="Valor" error={form.formState.errors.assets?.[index]?.value?.message}>
                  <Input inputMode="decimal" placeholder="0.00" {...form.register(`assets.${index}.value`)} />
                </Field>
                <Field label="Responsable" error={form.formState.errors.assets?.[index]?.responsibleId?.message}>
                  <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register(`assets.${index}.responsibleId`, { onChange: (event) => {
                    const collaborator = activeCollaborators.find((item) => item.id === event.target.value);
                    if (collaborator?.instalacion_id && activeFacilities.some((facility) => facility.id === collaborator.instalacion_id)) {
                      form.setValue(`assets.${index}.facilityId`, collaborator.instalacion_id, { shouldValidate: true });
                    }
                  } })}>
                    <option value="">Seleccione</option>
                    {activeCollaborators.map((collaborator) => (
                      <option key={collaborator.id} value={collaborator.id}>{collaborator.nombres} {collaborator.apellidos}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Instalación" error={form.formState.errors.assets?.[index]?.facilityId?.message}>
                  <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register(`assets.${index}.facilityId`)}>
                    <option value="">Seleccione</option>
                    {activeFacilities.map((facility) => (
                      <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>
                    ))}
                  </select>
                </Field>
              </div>
            ))}
          </section>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => void handleSaveDraft()}
            >
              {saveDraft.isPending ? "Guardando..." : "Guardar borrador"}
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => void handleConfirm()}
            >
              {createBatch.isPending || confirmDraft.isPending
                ? "Confirmando..."
                : "Confirmar alta"}
            </Button>
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Field = ({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
    {error && <p className="text-xs text-destructive">{error}</p>}
  </div>
);

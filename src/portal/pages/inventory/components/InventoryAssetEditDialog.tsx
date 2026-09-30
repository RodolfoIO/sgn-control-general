import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { inventoryAssetUpdateSchema, type InventoryAssetUpdateFormValues } from "@/features/inventory/schemas";
import type { InventoryAsset } from "@/interfaces/inventory/inventory.interface";
import { useInventoryTypesQuery, useUpdateInventoryAssetMutation } from "@/queries/inventory/useInventoryQuery";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { usePurchaseVouchersQuery } from "@/queries/useValesQuery";
import { getSelectableInventoryFacilities } from "@/features/inventory/facilityScope";
import { useAuthStore } from "@/store/auth.store";

export const InventoryAssetEditDialog = ({ open, onOpenChange, asset }: { open: boolean; onOpenChange: (open: boolean) => void; asset: InventoryAsset | null }) => {
  const typesQuery = useInventoryTypesQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const requisitionsQuery = useRequisicionesQuery([]);
  const purchaseVouchersQuery = usePurchaseVouchersQuery();
  const updateAsset = useUpdateInventoryAssetMutation();
  const user = useAuthStore((state) => state.user);
  const form = useForm<InventoryAssetUpdateFormValues>({ resolver: zodResolver(inventoryAssetUpdateSchema) });
  const purchaseMethod = useWatch({ control: form.control, name: "purchaseMethod" });
  const [purchaseYear, setPurchaseYear] = useState(() => String(new Date().getFullYear()));
  const requisitionByKey = useMemo(() => new Map((requisitionsQuery.data ?? []).map((item) => [item.correlativo ?? `${item.noGlobal}-${item.anio}`, item])), [requisitionsQuery.data]);
  const purchaseVoucherByKey = useMemo(() => new Map((purchaseVouchersQuery.data ?? []).map((item) => [item.displayKey, item])), [purchaseVouchersQuery.data]);
  const availablePurchaseYears = [...new Set([
    new Date().getFullYear(),
    ...(requisitionsQuery.data ?? []).map((item) => item.anio),
    ...(purchaseVouchersQuery.data ?? []).map((item) => item.year),
  ])].sort((a, b) => b - a);
  const visibleRequisitions = [...requisitionByKey.entries()].filter(([, item]) => !purchaseYear || String(item.anio) === purchaseYear);
  const visiblePurchaseVouchers = (purchaseVouchersQuery.data ?? []).filter((item) => !purchaseYear || String(item.year) === purchaseYear);

  useEffect(() => {
    if (!asset || !open) return;
    form.reset({ inventoryNumber: asset.inventoryNumber ?? "", assetTypeId: asset.assetTypeId, description: asset.description, brand: asset.brand ?? "", model: asset.model ?? "", serialNumber: asset.serialNumber ?? "", value: asset.value === null ? "" : String(asset.value), responsibleId: asset.responsibleId ?? "", facilityId: asset.facilityId ?? "", purchaseMethod: asset.purchaseMethod, requisitionKey: asset.requisition?.displayKey ?? "", purchaseVoucherKey: asset.purchaseVoucher?.displayKey ?? "", isFungible: asset.isFungible });
  }, [asset, form, open]);

  const onSubmit = async (values: InventoryAssetUpdateFormValues) => {
    if (!asset) return;
    const listed = values.purchaseMethod === "requisition" && values.requisitionKey ? requisitionByKey.get(values.requisitionKey) : undefined;
    const existingVoucher = asset.purchaseVoucher?.displayKey === values.purchaseVoucherKey ? asset.purchaseVoucher : null;
    const purchaseVoucher = values.purchaseMethod === "voucher" ? purchaseVoucherByKey.get(values.purchaseVoucherKey) ?? existingVoucher : null;
    if (values.purchaseMethod === "requisition" && (!values.requisitionKey || (!listed && values.requisitionKey !== asset.requisition?.displayKey))) { form.setError("requisitionKey", { message: "Seleccione una requisición válida" }); return; }
    if (values.purchaseMethod === "voucher" && !purchaseVoucher) { form.setError("purchaseVoucherKey", { message: "Seleccione un vale de compra válido" }); return; }
    const requisition = values.purchaseMethod === "requisition" ? listed ? { displayKey: values.requisitionKey, year: listed.anio, globalNumber: listed.noGlobal, correlation: listed.correlativo, action: listed.accion } : asset.requisition : null;
    try {
      await updateAsset.mutateAsync({ id: asset.id, inventoryNumber: values.inventoryNumber, assetTypeId: values.assetTypeId, description: values.description, brand: values.brand || undefined, model: values.model || undefined, serialNumber: values.serialNumber || undefined, value: Number(values.value), responsibleId: values.responsibleId, facilityId: values.facilityId, purchaseMethod: values.purchaseMethod, requisition, purchaseVoucher, isFungible: values.isFungible });
      toast.success("Bien actualizado"); onOpenChange(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo actualizar el bien"); }
  };

  const activeTypes = (typesQuery.data ?? []).filter((item) => item.isActive);
  const selectableFacilities = getSelectableInventoryFacilities(facilitiesQuery.data ?? [], user);
  const currentFacility = (facilitiesQuery.data ?? []).find((item) => item.id === asset?.facilityId);
  const activeFacilities = currentFacility && !selectableFacilities.some((item) => item.id === currentFacility.id)
    ? [...selectableFacilities, currentFacility]
    : selectableFacilities;
  const activeCollaborators = (collaboratorsQuery.data ?? []).filter((item) => item.es_activo);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto sm:w-[calc(100vw-3rem)] sm:max-w-3xl"><DialogHeader><DialogTitle>Editar bien</DialogTitle><DialogDescription>Corrige la información actual. La corrección no genera un vale de traslado.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}><div className="grid gap-4 sm:grid-cols-2"><Field label="Número de inventario" error={form.formState.errors.inventoryNumber?.message}><Input {...form.register("inventoryNumber")} /></Field><Field label="Tipo" error={form.formState.errors.assetTypeId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("assetTypeId")}><option value="">Seleccione</option>{activeTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Marca"><Input {...form.register("brand")} /></Field><Field label="Modelo"><Input {...form.register("model")} /></Field><Field label="Serie"><Input {...form.register("serialNumber")} /></Field><Field label="Valor" error={form.formState.errors.value?.message}><Input inputMode="decimal" {...form.register("value")} /></Field><Field label="Responsable" error={form.formState.errors.responsibleId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("responsibleId", { onChange: (event) => { const collaborator = activeCollaborators.find((item) => item.id === event.target.value); if (collaborator?.instalacion_id && activeFacilities.some((facility) => facility.id === collaborator.instalacion_id)) form.setValue("facilityId", collaborator.instalacion_id, { shouldValidate: true }); } })}><option value="">Seleccione</option>{activeCollaborators.map((item) => <option key={item.id} value={item.id}>{item.nombres} {item.apellidos}</option>)}</select></Field><Field label="Instalación" error={form.formState.errors.facilityId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("facilityId")}><option value="">Seleccione</option>{activeFacilities.map((item) => <option key={item.id} value={item.id}>{item.nombre_instalacion}</option>)}</select></Field><Field label="Año de compra"><select aria-label="Filtrar compras por año" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={purchaseYear} onChange={(event) => { setPurchaseYear(event.target.value); if (purchaseMethod === "requisition") form.setValue("requisitionKey", ""); else form.setValue("purchaseVoucherKey", ""); }}><option value="">Todos los años</option>{availablePurchaseYears.map((year) => <option key={year} value={year}>{year}</option>)}</select></Field><Field label="Método de compra"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("purchaseMethod")}><option value="requisition">Requisición</option><option value="voucher">Vale de compra</option></select></Field>{purchaseMethod === "requisition" ? <Field label="Requisición" error={form.formState.errors.requisitionKey?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("requisitionKey")}><option value="">Seleccione</option>{asset?.requisition && !requisitionByKey.has(asset.requisition.displayKey) && <option value={asset.requisition.displayKey}>{asset.requisition.displayKey}</option>}{visibleRequisitions.map(([key, item]) => <option key={key} value={key}>{key} · {item.solicitante}</option>)}</select></Field> : <Field label="Vale de compra" error={form.formState.errors.purchaseVoucherKey?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("purchaseVoucherKey")}><option value="">Seleccione</option>{asset?.purchaseVoucher && !purchaseVoucherByKey.has(asset.purchaseVoucher.displayKey) && <option value={asset.purchaseVoucher.displayKey}>Vale {asset.purchaseVoucher.displayKey} · {asset.purchaseVoucher.action}</option>}{visiblePurchaseVouchers.map((voucher) => <option key={voucher.displayKey} value={voucher.displayKey}>Vale {voucher.number}-{voucher.year} · {voucher.applicant || "Solicitante no disponible"}</option>)}</select></Field>}<label className="flex h-10 items-center gap-2 rounded-md border px-3 text-sm"><input type="checkbox" {...form.register("isFungible")} /> Bien fungible</label></div><Field label="Descripción" error={form.formState.errors.description?.message}><Textarea {...form.register("description")} /></Field><Button className="w-full" type="submit" disabled={updateAsset.isPending}>{updateAsset.isPending ? "Guardando..." : "Guardar cambios"}</Button></form></DialogContent></Dialog>;
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-xs text-destructive">{error}</p>}</div>;

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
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
import { getSelectableInventoryFacilities } from "@/features/inventory/facilityScope";
import { useAuthStore } from "@/store/auth.store";

export const InventoryAssetEditDialog = ({ open, onOpenChange, asset }: { open: boolean; onOpenChange: (open: boolean) => void; asset: InventoryAsset | null }) => {
  const typesQuery = useInventoryTypesQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const requisitionsQuery = useRequisicionesQuery([]);
  const updateAsset = useUpdateInventoryAssetMutation();
  const user = useAuthStore((state) => state.user);
  const form = useForm<InventoryAssetUpdateFormValues>({ resolver: zodResolver(inventoryAssetUpdateSchema) });
  const requisitionByKey = useMemo(() => new Map((requisitionsQuery.data ?? []).map((item) => [item.correlativo ?? `${item.noGlobal}-${item.anio}`, item])), [requisitionsQuery.data]);

  useEffect(() => {
    if (!asset || !open) return;
    form.reset({ inventoryNumber: asset.inventoryNumber ?? "", assetTypeId: asset.assetTypeId, description: asset.description, brand: asset.brand ?? "", model: asset.model ?? "", serialNumber: asset.serialNumber ?? "", value: asset.value === null ? "" : String(asset.value), responsibleId: asset.responsibleId ?? "", facilityId: asset.facilityId ?? "", requisitionKey: asset.requisition?.displayKey ?? "", isFungible: asset.isFungible });
  }, [asset, form, open]);

  const onSubmit = async (values: InventoryAssetUpdateFormValues) => {
    if (!asset) return;
    const listed = values.requisitionKey ? requisitionByKey.get(values.requisitionKey) : undefined;
    if (values.requisitionKey && !listed && values.requisitionKey !== asset.requisition?.displayKey) {
      form.setError("requisitionKey", { message: "Seleccione una requisición válida o déjela vacía" });
      return;
    }
    const requisition = listed ? { displayKey: values.requisitionKey, year: listed.anio, globalNumber: listed.noGlobal, correlation: listed.correlativo, action: listed.accion } : values.requisitionKey ? asset.requisition : null;
    try {
      await updateAsset.mutateAsync({ id: asset.id, inventoryNumber: values.inventoryNumber, assetTypeId: values.assetTypeId, description: values.description, brand: values.brand || undefined, model: values.model || undefined, serialNumber: values.serialNumber || undefined, value: Number(values.value), responsibleId: values.responsibleId, facilityId: values.facilityId, requisition, isFungible: values.isFungible });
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
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto sm:w-[calc(100vw-3rem)] sm:max-w-3xl"><DialogHeader><DialogTitle>Editar bien</DialogTitle><DialogDescription>Corrige la información actual. La corrección no genera un vale de traslado.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}><div className="grid gap-4 sm:grid-cols-2"><Field label="Número de inventario" error={form.formState.errors.inventoryNumber?.message}><Input {...form.register("inventoryNumber")} /></Field><Field label="Tipo" error={form.formState.errors.assetTypeId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("assetTypeId")}><option value="">Seleccione</option>{activeTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Marca"><Input {...form.register("brand")} /></Field><Field label="Modelo"><Input {...form.register("model")} /></Field><Field label="Serie"><Input {...form.register("serialNumber")} /></Field><Field label="Valor" error={form.formState.errors.value?.message}><Input inputMode="decimal" {...form.register("value")} /></Field><Field label="Responsable" error={form.formState.errors.responsibleId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("responsibleId", { onChange: (event) => { const collaborator = activeCollaborators.find((item) => item.id === event.target.value); if (collaborator?.instalacion_id && activeFacilities.some((facility) => facility.id === collaborator.instalacion_id)) form.setValue("facilityId", collaborator.instalacion_id, { shouldValidate: true }); } })}><option value="">Seleccione</option>{activeCollaborators.map((item) => <option key={item.id} value={item.id}>{item.nombres} {item.apellidos}</option>)}</select></Field><Field label="Instalación" error={form.formState.errors.facilityId?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("facilityId")}><option value="">Seleccione</option>{activeFacilities.map((item) => <option key={item.id} value={item.id}>{item.nombre_instalacion}</option>)}</select></Field><Field label="Requisición (opcional)" error={form.formState.errors.requisitionKey?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("requisitionKey")}><option value="">Sin requisición</option>{asset?.requisition && !requisitionByKey.has(asset.requisition.displayKey) && <option value={asset.requisition.displayKey}>{asset.requisition.displayKey}</option>}{[...requisitionByKey.entries()].map(([key, item]) => <option key={key} value={key}>{key} · {item.solicitante}</option>)}</select></Field><label className="flex h-10 items-center gap-2 rounded-md border px-3 text-sm"><input type="checkbox" {...form.register("isFungible")} /> Bien fungible</label></div><Field label="Descripción" error={form.formState.errors.description?.message}><Textarea {...form.register("description")} /></Field><Button className="w-full" type="submit" disabled={updateAsset.isPending}>{updateAsset.isPending ? "Guardando..." : "Guardar cambios"}</Button></form></DialogContent></Dialog>;
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-xs text-destructive">{error}</p>}</div>;

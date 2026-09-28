import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  inventoryVoucherSchema,
  type InventoryVoucherFormValues,
} from "@/features/inventory/schemas";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import {
  useCreateInventoryVoucherMutation,
  useInventoryOperationAssetsQuery,
  useInventoryVoucherDetailQuery,
  useUpdateInventoryVoucherMutation,
} from "@/queries/inventory/useInventoryQuery";
import { InventoryLoadingState } from "./InventoryPageState";
import { getSelectableInventoryFacilities } from "@/features/inventory/facilityScope";
import { useAuthStore } from "@/store/auth.store";

interface InventoryVoucherDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  voucherId?: string;
}

export const InventoryVoucherDialog = ({
  open,
  onOpenChange,
  voucherId,
}: InventoryVoucherDialogProps) => {
  const [assetSearch, setAssetSearch] = useState("");
  const detailQuery = useInventoryVoucherDetailQuery(voucherId);
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const createVoucher = useCreateInventoryVoucherMutation();
  const updateVoucher = useUpdateInventoryVoucherMutation();
  const user = useAuthStore((state) => state.user);
  const form = useForm<InventoryVoucherFormValues>({
    resolver: zodResolver(inventoryVoucherSchema),
    defaultValues: {
      sourceResponsibleId: "",
      sourceFacilityId: "",
      destinationResponsibleId: "",
      destinationFacilityId: "",
      assetIds: [],
      observations: "",
    },
  });
  const sourceResponsibleId = useWatch({
    control: form.control,
    name: "sourceResponsibleId",
  });
  const sourceFacilityId = useWatch({ control: form.control, name: "sourceFacilityId" });
  const destinationFacilityId = useWatch({ control: form.control, name: "destinationFacilityId" });
  const selectedAssetIds = useWatch({
    control: form.control,
    name: "assetIds",
  });
  const assetsQuery = useInventoryOperationAssetsQuery(
    "vale",
    sourceResponsibleId || undefined,
    sourceFacilityId || undefined,
    undefined,
    assetSearch,
    1,
    100,
  );

  useEffect(() => {
    if (voucherId && detailQuery.data) {
      form.reset({
        sourceResponsibleId: detailQuery.data.voucher.sourceResponsibleId,
        sourceFacilityId: detailQuery.data.voucher.sourceFacilityId,
        destinationResponsibleId:
          detailQuery.data.voucher.destinationResponsibleId,
        destinationFacilityId: detailQuery.data.voucher.destinationFacilityId,
        assetIds: detailQuery.data.assets.map((asset) => asset.assetId),
        observations: detailQuery.data.voucher.observations ?? "",
      });
    } else if (!voucherId && open) {
      form.reset({
        sourceResponsibleId: "",
        sourceFacilityId: "",
        destinationResponsibleId: "",
        destinationFacilityId: "",
        assetIds: [],
        observations: "",
      });
    }
  }, [detailQuery.data, form, open, voucherId]);

  const facilities = useMemo(() => {
    const allFacilities = facilitiesQuery.data ?? [];
    const selectable = getSelectableInventoryFacilities(allFacilities, user);
    const selectedIds = new Set([
      sourceFacilityId,
      destinationFacilityId,
      detailQuery.data?.voucher.sourceFacilityId,
      detailQuery.data?.voucher.destinationFacilityId,
    ]);
    return [
      ...selectable,
      ...allFacilities.filter(
        (facility) =>
          selectedIds.has(facility.id) &&
          !selectable.some((item) => item.id === facility.id),
      ),
    ];
  }, [
    destinationFacilityId,
    detailQuery.data,
    facilitiesQuery.data,
    sourceFacilityId,
    user,
  ]);
  const collaborators = useMemo(
    () => collaboratorsQuery.data ?? [],
    [collaboratorsQuery.data],
  );
  const activeDestinationCollaborators = useMemo(
    () => collaborators.filter((collaborator) => collaborator.es_activo),
    [collaborators],
  );
  const facilityById = useMemo(
    () =>
      new Map(
        facilities.map((facility) => [
          facility.id,
          facility.nombre_instalacion,
        ]),
      ),
    [facilities],
  );
  const sourceResponsible = collaborators.find((collaborator) => collaborator.id === sourceResponsibleId);
  const sourceFacilityName = facilityById.get(sourceFacilityId);
  const assets = useMemo(
    () => assetsQuery.data?.items ?? [],
    [assetsQuery.data?.items],
  );
  const staleSelectedAssets = useMemo(() => {
    if (!detailQuery.data) return [];
    const availableIds = new Set(assets.map((asset) => asset.id));
    const selectedIds = new Set(selectedAssetIds);
    return detailQuery.data.assets.filter(
      (asset) => selectedIds.has(asset.assetId) && !availableIds.has(asset.assetId),
    );
  }, [assets, detailQuery.data, selectedAssetIds]);

  const onSubmit = async (values: InventoryVoucherFormValues) => {
    if (!values.sourceFacilityId || !values.destinationFacilityId) {
      toast.error("Seleccione las instalaciones de origen y destino");
      return;
    }
    if (staleSelectedAssets.length > 0) {
      toast.error("Retira los bienes cuyo origen cambió antes de guardar");
      return;
    }

    const input = {
      sourceResponsibleId: values.sourceResponsibleId,
      sourceFacilityId: values.sourceFacilityId,
      destinationResponsibleId: values.destinationResponsibleId,
      destinationFacilityId: values.destinationFacilityId,
      assetIds: values.assetIds,
      observations: values.observations,
    };

    try {
      if (voucherId) {
        await updateVoucher.mutateAsync({ id: voucherId, input });
        toast.success("Borrador actualizado");
      } else {
        await createVoucher.mutateAsync(input);
        toast.success("Borrador creado");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar el vale");
    }
  };

  const isLoading =
    facilitiesQuery.isLoading ||
    collaboratorsQuery.isLoading ||
    (Boolean(voucherId) && detailQuery.isLoading);
  const sourceRegistration = form.register("sourceResponsibleId");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-x-hidden overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{voucherId ? "Editar borrador" : "Nuevo vale de traslado"}</DialogTitle>
          <DialogDescription>
            Las instalaciones se proponen según cada responsable y pueden ajustarse.
            Los bienes se filtran por el responsable y la instalación de origen.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? <InventoryLoadingState /> : (
          <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
              <Field label="Emisor" error={form.formState.errors.sourceResponsibleId?.message}>
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  {...sourceRegistration}
                  onChange={(event) => {
                    sourceRegistration.onChange(event);
                    form.setValue("assetIds", [], { shouldValidate: true });
                    setAssetSearch("");
                    const collaborator = collaborators.find((item) => item.id === event.target.value);
                    form.setValue("sourceFacilityId", collaborator?.instalacion_id ?? "", { shouldValidate: true });
                    if (
                      form.getValues("destinationResponsibleId") ===
                      event.target.value
                    ) {
                      form.setValue("destinationResponsibleId", "");
                    }
                  }}
                >
                  <option value="">Seleccione</option>
                  {collaborators.map((collaborator) => <option key={collaborator.id} value={collaborator.id}>{collaborator.nombres} {collaborator.apellidos}</option>)}
                </select>
              </Field>
              <Field label="Instalación de origen" error={form.formState.errors.sourceFacilityId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("sourceFacilityId", { onChange: () => form.setValue("assetIds", [], { shouldValidate: true }) })}>
                  <option value="">Seleccione</option>{facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}
                </select>
              </Field>
              <Field label="Receptor" error={form.formState.errors.destinationResponsibleId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("destinationResponsibleId", { onChange: (event) => {
                  const collaborator = activeDestinationCollaborators.find((item) => item.id === event.target.value);
                  form.setValue("destinationFacilityId", collaborator?.instalacion_id ?? "", { shouldValidate: true });
                } })}>
                  <option value="">Seleccione</option>
                  {activeDestinationCollaborators
                    .filter((collaborator) => collaborator.id !== sourceResponsibleId)
                    .map((collaborator) => <option key={collaborator.id} value={collaborator.id}>{collaborator.nombres} {collaborator.apellidos}</option>)}
                </select>
              </Field>
              <Field label="Instalación de destino" error={form.formState.errors.destinationFacilityId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("destinationFacilityId")}>
                  <option value="">Seleccione</option>{facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}
                </select>
              </Field>
            </div>
            <Controller
              control={form.control}
              name="assetIds"
              render={({ field }) => (
                <div className="space-y-2">
                  <Label>Bienes</Label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={assets.length === 0} onClick={() => field.onChange([...new Set([...field.value, ...assets.map((asset) => asset.id)])])}>Seleccionar todos</Button>
                    <Button type="button" size="sm" variant="outline" disabled={field.value.length === 0} onClick={() => field.onChange([])}>Deseleccionar todos</Button>
                  </div>
                  <Input
                    value={assetSearch}
                    onChange={(event) => setAssetSearch(event.target.value)}
                    placeholder={sourceResponsibleId ? "Buscar por inventario, descripción, marca, modelo o serie" : "Selecciona primero un emisor"}
                    aria-label="Buscar bienes para el vale"
                    disabled={!sourceResponsibleId || !sourceFacilityId}
                  />
                  <div className="max-h-80 space-y-2 overflow-y-auto rounded-lg border p-3">
                    {!sourceResponsibleId && (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        Selecciona al emisor para ver sus bienes.
                      </p>
                    )}
                    {sourceResponsibleId && assetsQuery.isLoading && (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        Cargando bienes del emisor...
                      </p>
                    )}
                    {staleSelectedAssets.map((asset) => (
                      <label key={asset.assetId} className="flex cursor-pointer items-start gap-3 rounded-md bg-destructive/10 p-2">
                        <Checkbox checked onCheckedChange={() => field.onChange(field.value.filter((id) => id !== asset.assetId))} />
                        <span className="min-w-0"><span className="block font-medium">{asset.inventoryNumber}</span><span className="block text-xs text-destructive">Su responsable o instalación de origen cambió. Retíralo del vale.</span></span>
                      </label>
                    ))}
                    {assets.map((asset) => {
                      const selected = field.value.includes(asset.id);
                      return (
                        <label key={asset.id} className="flex min-w-0 cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted">
                          <Checkbox checked={selected} onCheckedChange={(checked) => field.onChange(checked ? [...field.value, asset.id] : field.value.filter((id) => id !== asset.id))} />
                          <span className="min-w-0"><span className="block font-medium">{asset.inventoryNumber}</span><span className="block break-words text-xs text-muted-foreground">{asset.description} · {asset.responsibleName} · {asset.facilityName}</span></span>
                        </label>
                      );
                    })}
                    {sourceResponsibleId && !assetsQuery.isLoading && assets.length === 0 && staleSelectedAssets.length === 0 && (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        No hay bienes disponibles para este emisor e instalación.
                      </p>
                    )}
                  </div>
                  {form.formState.errors.assetIds?.message && <p className="text-xs text-destructive">{form.formState.errors.assetIds.message}</p>}
                  {selectedAssetIds.length > 0 && sourceResponsible && sourceFacilityName && (
                    <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                      {selectedAssetIds.length} {selectedAssetIds.length === 1 ? "bien seleccionado" : "bienes seleccionados"} de {sourceResponsible.nombres} {sourceResponsible.apellidos} · {sourceFacilityName}
                    </p>
                  )}
                </div>
              )}
            />
            <Field label="Observaciones" error={form.formState.errors.observations?.message}>
              <Textarea rows={3} placeholder="Observaciones que aparecerán en el vale impreso" {...form.register("observations")} />
            </Field>
            <Button className="w-full" type="submit" disabled={createVoucher.isPending || updateVoucher.isPending || staleSelectedAssets.length > 0 || !sourceFacilityId || !destinationFacilityId}>
              {createVoucher.isPending || updateVoucher.isPending ? "Guardando..." : "Guardar borrador"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-xs text-destructive">{error}</p>}</div>;

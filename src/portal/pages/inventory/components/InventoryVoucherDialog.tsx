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
  const assetsQuery = useInventoryOperationAssetsQuery("vale", assetSearch, 1, 100);
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const createVoucher = useCreateInventoryVoucherMutation();
  const updateVoucher = useUpdateInventoryVoucherMutation();
  const form = useForm<InventoryVoucherFormValues>({
    resolver: zodResolver(inventoryVoucherSchema),
    defaultValues: {
      destinationResponsibleId: "",
      destinationFacilityId: "",
      assetIds: [],
    },
  });
  const selectedAssetIds = useWatch({
    control: form.control,
    name: "assetIds",
  });

  useEffect(() => {
    if (voucherId && detailQuery.data) {
      form.reset({
        destinationResponsibleId:
          detailQuery.data.voucher.destinationResponsibleId,
        destinationFacilityId: detailQuery.data.voucher.destinationFacilityId,
        assetIds: detailQuery.data.assets.map((asset) => asset.assetId),
      });
    } else if (!voucherId && open) {
      form.reset({
        destinationResponsibleId: "",
        destinationFacilityId: "",
        assetIds: [],
      });
    }
  }, [detailQuery.data, form, open, voucherId]);

  const activeFacilities = (facilitiesQuery.data ?? []).filter(
    (facility) => facility.es_activo,
  );
  const activeCollaborators = (collaboratorsQuery.data ?? []).filter(
    (collaborator) => collaborator.es_activo,
  );
  const assets = useMemo(
    () => assetsQuery.data?.items ?? [],
    [assetsQuery.data?.items],
  );
  const originSummary = useMemo(() => {
    const selectedIds = new Set(selectedAssetIds);
    const groups = new Map<string, number>();
    assets.forEach((asset) => {
      if (!selectedIds.has(asset.id)) return;
      const origin = `${asset.responsibleName} · ${asset.facilityName}`;
      groups.set(origin, (groups.get(origin) ?? 0) + 1);
    });
    return [...groups.entries()];
  }, [assets, selectedAssetIds]);

  const onSubmit = async (values: InventoryVoucherFormValues) => {
    const unchangedAsset = assets.find(
      (asset) =>
        values.assetIds.includes(asset.id) &&
        asset.responsibleId === values.destinationResponsibleId &&
        asset.facilityId === values.destinationFacilityId,
    );
    if (unchangedAsset) {
      toast.error(
        `El bien ${unchangedAsset.inventoryNumber} ya tiene ese responsable e instalación`,
      );
      return;
    }

    const input = {
      destinationResponsibleId: values.destinationResponsibleId,
      destinationFacilityId: values.destinationFacilityId,
      assetIds: values.assetIds,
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
    assetsQuery.isLoading ||
    facilitiesQuery.isLoading ||
    collaboratorsQuery.isLoading ||
    (Boolean(voucherId) && detailQuery.isLoading);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{voucherId ? "Editar borrador" : "Nuevo vale de traslado"}</DialogTitle>
          <DialogDescription>Selecciona un destino común y los bienes que se trasladarán.</DialogDescription>
        </DialogHeader>
        {isLoading ? <InventoryLoadingState /> : (
          <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Responsable de destino" error={form.formState.errors.destinationResponsibleId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("destinationResponsibleId")}>
                  <option value="">Seleccione</option>
                  {activeCollaborators.map((collaborator) => <option key={collaborator.id} value={collaborator.id}>{collaborator.nombres} {collaborator.apellidos}</option>)}
                </select>
              </Field>
              <Field label="Instalación de destino" error={form.formState.errors.destinationFacilityId?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("destinationFacilityId")}>
                  <option value="">Seleccione</option>
                  {activeFacilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}
                </select>
              </Field>
            </div>
            <Controller
              control={form.control}
              name="assetIds"
              render={({ field }) => (
                <div className="space-y-2">
                  <Label>Bienes</Label>
                  <Input
                    value={assetSearch}
                    onChange={(event) => setAssetSearch(event.target.value)}
                    placeholder="Buscar por inventario, serie, responsable o instalación"
                    aria-label="Buscar bienes para el vale"
                  />
                  <div className="max-h-80 space-y-2 overflow-y-auto rounded-lg border p-3">
                    {assets.map((asset) => {
                      const selected = field.value.includes(asset.id);
                      return (
                        <label key={asset.id} className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted">
                          <Checkbox checked={selected} onCheckedChange={(checked) => field.onChange(checked ? [...field.value, asset.id] : field.value.filter((id) => id !== asset.id))} />
                          <span className="min-w-0"><span className="block font-medium">{asset.inventoryNumber}</span><span className="block truncate text-xs text-muted-foreground">{asset.description} · {asset.responsibleName} · {asset.facilityName}</span></span>
                        </label>
                      );
                    })}
                  </div>
                  {form.formState.errors.assetIds?.message && <p className="text-xs text-destructive">{form.formState.errors.assetIds.message}</p>}
                  {originSummary.length > 0 && (
                    <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                      <p className="mb-1 font-medium text-foreground">Resumen de orígenes</p>
                      {originSummary.map(([origin, quantity]) => (
                        <p key={origin}>{origin}: {quantity} {quantity === 1 ? "bien" : "bienes"}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            />
            <Button className="w-full" type="submit" disabled={createVoucher.isPending || updateVoucher.isPending}>
              {createVoucher.isPending || updateVoucher.isPending ? "Guardando..." : "Guardar borrador"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-xs text-destructive">{error}</p>}</div>;

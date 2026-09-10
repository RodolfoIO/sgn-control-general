import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
  inventoryMaintenanceSchema,
  type InventoryMaintenanceFormValues,
} from "@/features/inventory/schemas";
import type { InventoryMaintenance } from "@/interfaces/inventory/inventory.interface";
import {
  useInventoryOperationAssetsQuery,
  useSaveInventoryMaintenanceMutation,
} from "@/queries/inventory/useInventoryQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useInventoryTypesQuery } from "@/queries/inventory/useInventoryQuery";

interface InventoryMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  maintenance?: InventoryMaintenance;
}

const emptyValues: InventoryMaintenanceFormValues = {
  assetId: "",
  type: "mantenimiento",
  performedDate: new Date().toLocaleDateString("en-CA"),
  description: "",
  provider: "",
  cost: "",
  notes: "",
  evidenceUrl: "",
};

export const InventoryMaintenanceDialog = ({
  open,
  onOpenChange,
  maintenance,
}: InventoryMaintenanceDialogProps) => {
  const [assetSearch, setAssetSearch] = useState(
    maintenance?.inventoryNumber ?? "",
  );
  const [facilityId, setFacilityId] = useState("");
  const [assetTypeId, setAssetTypeId] = useState("");
  const [assetPage, setAssetPage] = useState(1);
  const facilitiesQuery = useFacilitiesQuery();
  const typesQuery = useInventoryTypesQuery();
  const assetsQuery = useInventoryOperationAssetsQuery(
    "mantenimiento",
    undefined,
    facilityId || undefined,
    assetTypeId || undefined,
    assetSearch.trim(),
    assetPage,
    20,
  );
  const saveMaintenance = useSaveInventoryMaintenanceMutation();
  const form = useForm<InventoryMaintenanceFormValues>({
    resolver: zodResolver(inventoryMaintenanceSchema),
    defaultValues: maintenance
      ? {
          assetId: maintenance.assetId,
          type: maintenance.type,
          performedDate: maintenance.performedDate,
          description: maintenance.description,
          provider: maintenance.provider,
          cost: maintenance.cost === null ? "" : String(maintenance.cost),
          notes: maintenance.notes ?? "",
          evidenceUrl: maintenance.evidenceUrl ?? "",
        }
      : emptyValues,
  });

  const onSubmit = async (values: InventoryMaintenanceFormValues) => {
    try {
      await saveMaintenance.mutateAsync({
        id: maintenance?.id,
        assetId: values.assetId,
        type: values.type,
        performedDate: values.performedDate,
        description: values.description,
        provider: values.provider,
        cost: values.cost === "" ? null : Number(values.cost),
        notes: values.notes || null,
        evidenceUrl: values.evidenceUrl || null,
      });
      toast.success(maintenance ? "Registro corregido" : "Trabajo registrado");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo guardar el mantenimiento",
      );
    }
  };

  const selectedAssetMissing =
    maintenance &&
    !assetsQuery.data?.items.some((asset) => asset.id === maintenance.assetId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto sm:w-[calc(100vw-3rem)] sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {maintenance ? "Corregir trabajo realizado" : "Registrar trabajo realizado"}
          </DialogTitle>
          <DialogDescription>
            Inventario conserva únicamente mantenimientos y reparaciones ya realizados.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <Label htmlFor="maintenance-asset-search">Buscar bien</Label>
            <Input
              id="maintenance-asset-search"
              value={assetSearch}
              onChange={(event) => { setAssetSearch(event.target.value); setAssetPage(1); }}
              placeholder="Inventario, serie, responsable o instalación"
              disabled={Boolean(maintenance)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={facilityId} onChange={(event) => { setFacilityId(event.target.value); setAssetPage(1); }} disabled={Boolean(maintenance)}>
                <option value="">Todas las instalaciones</option>
                {(facilitiesQuery.data ?? []).filter((facility) => facility.es_activo).map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}
              </select>
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={assetTypeId} onChange={(event) => { setAssetTypeId(event.target.value); setAssetPage(1); }} disabled={Boolean(maintenance)}>
                <option value="">Todos los tipos de bien</option>
                {(typesQuery.data ?? []).filter((type) => type.isActive).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </div>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              aria-label="Bien inventariable"
              disabled={Boolean(maintenance)}
              {...form.register("assetId")}
            >
              <option value="">Seleccione un bien</option>
              {selectedAssetMissing && maintenance && (
                <option value={maintenance.assetId}>
                  {maintenance.inventoryNumber} · {maintenance.assetDescription}
                </option>
              )}
              {assetsQuery.data?.items.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.inventoryNumber} · {asset.description}
                </option>
              ))}
            </select>
            <FieldError message={form.formState.errors.assetId?.message} />
            {(assetsQuery.data?.total ?? 0) > 20 && (
              <div className="flex items-center justify-between text-sm">
                <Button type="button" variant="outline" size="sm" disabled={assetPage === 1} onClick={() => setAssetPage((page) => page - 1)}>Anterior</Button>
                <span>Página {assetPage}</span>
                <Button type="button" variant="outline" size="sm" disabled={assetPage * 20 >= (assetsQuery.data?.total ?? 0)} onClick={() => setAssetPage((page) => page + 1)}>Siguiente</Button>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo" error={form.formState.errors.type?.message}>
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("type")}>
                <option value="mantenimiento">Mantenimiento</option>
                <option value="reparacion">Reparación</option>
              </select>
            </Field>
            <Field label="Fecha realizada" error={form.formState.errors.performedDate?.message}>
              <Input type="date" max={new Date().toLocaleDateString("en-CA")} {...form.register("performedDate")} />
            </Field>
          </div>

          <Field label="Descripción del trabajo" error={form.formState.errors.description?.message}>
            <Textarea rows={3} {...form.register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Proveedor o taller" error={form.formState.errors.provider?.message}>
              <Input {...form.register("provider")} />
            </Field>
            <Field label="Costo (opcional)" error={form.formState.errors.cost?.message}>
              <Input inputMode="decimal" placeholder="0.00" {...form.register("cost")} />
            </Field>
          </div>
          <Field label="Observaciones (opcional)" error={form.formState.errors.notes?.message}>
            <Textarea rows={3} {...form.register("notes")} />
          </Field>
          <Field label="Evidencia en OneDrive o SharePoint (opcional)" error={form.formState.errors.evidenceUrl?.message}>
            <Input type="url" placeholder="https://..." {...form.register("evidenceUrl")} />
          </Field>
          <Button className="w-full" type="submit" disabled={saveMaintenance.isPending}>
            {saveMaintenance.isPending ? "Guardando..." : "Guardar trabajo"}
          </Button>
        </form>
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
    <FieldError message={error} />
  </div>
);

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="text-xs text-destructive">{message}</p> : null;

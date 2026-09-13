import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getInventoryFacilitiesInScope } from "@/features/inventory/facilityScope";
import { inventoryMaintenanceSchema, type InventoryMaintenanceFormValues } from "@/features/inventory/schemas";
import type { InventoryMaintenance } from "@/interfaces/inventory/inventory.interface";
import { useInventoryMaintenanceAssetTypesQuery, useInventoryOperationAssetsQuery, useSaveInventoryMaintenanceBatchMutation, useSaveInventoryMaintenanceMutation } from "@/queries/inventory/useInventoryQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useAuthStore } from "@/store/auth.store";

interface InventoryMaintenanceDialogProps { open: boolean; onOpenChange: (open: boolean) => void; maintenance?: InventoryMaintenance; }

const emptyValues: InventoryMaintenanceFormValues = { assetId: "", type: "mantenimiento", performedDate: new Date().toLocaleDateString("en-CA"), description: "", provider: "", cost: "", notes: "", evidenceUrl: "" };

export const InventoryMaintenanceDialog = ({ open, onOpenChange, maintenance }: InventoryMaintenanceDialogProps) => {
  const [facilityId, setFacilityId] = useState("");
  const [assetTypeId, setAssetTypeId] = useState("");
  const [assetPage, setAssetPage] = useState(1);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const facilitiesQuery = useFacilitiesQuery();
  const user = useAuthStore((state) => state.user);
  const facilitiesInScope = getInventoryFacilitiesInScope(facilitiesQuery.data ?? [], user).filter((facility) => facility.es_activo);
  const maintenanceTypesQuery = useInventoryMaintenanceAssetTypesQuery(facilityId);
  const assetsQuery = useInventoryOperationAssetsQuery("mantenimiento", undefined, facilityId || undefined, assetTypeId || undefined, "", assetPage, 20);
  const saveMaintenance = useSaveInventoryMaintenanceMutation();
  const saveMaintenanceBatch = useSaveInventoryMaintenanceBatchMutation();
  const form = useForm<InventoryMaintenanceFormValues>({
    resolver: zodResolver(inventoryMaintenanceSchema),
    defaultValues: maintenance ? { assetId: maintenance.assetId, type: maintenance.type, performedDate: maintenance.performedDate, description: maintenance.description, provider: maintenance.provider, cost: maintenance.cost === null ? "" : String(maintenance.cost), notes: maintenance.notes ?? "", evidenceUrl: maintenance.evidenceUrl ?? "" } : emptyValues,
  });

  const resetSelection = () => { setSelectedAssetIds([]); form.setValue("assetId", "", { shouldValidate: true }); setAssetPage(1); };
  const toggleAsset = (assetId: string, checked: boolean) => setSelectedAssetIds((current) => {
    const next = checked ? [...current, assetId] : current.filter((id) => id !== assetId);
    form.setValue("assetId", next[0] ?? "", { shouldValidate: true });
    return next;
  });

  const onSubmit = async (values: InventoryMaintenanceFormValues) => {
    try {
      if (maintenance) {
        await saveMaintenance.mutateAsync({ id: maintenance.id, assetId: values.assetId, type: values.type, performedDate: values.performedDate, description: values.description, provider: values.provider, cost: values.cost === "" ? null : Number(values.cost), notes: values.notes || null, evidenceUrl: values.evidenceUrl || null });
        toast.success("Registro corregido");
      } else {
        if (!facilityId || !assetTypeId) { toast.error("Seleccione la instalación y el tipo de bien"); return; }
        const result = await saveMaintenanceBatch.mutateAsync({ assetIds: selectedAssetIds, facilityId, assetTypeId, type: values.type, performedDate: values.performedDate, description: values.description, provider: values.provider, cost: values.cost === "" ? null : Number(values.cost), notes: values.notes || null, evidenceUrl: values.evidenceUrl || null });
        toast.success(`${result.cantidad} ${result.cantidad === 1 ? "equipo registrado" : "equipos registrados"}`);
      }
      onOpenChange(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo guardar el mantenimiento"); }
  };

  const selectedAssetMissing = maintenance && !assetsQuery.data?.items.some((asset) => asset.id === maintenance.assetId);
  const isSaving = saveMaintenance.isPending || saveMaintenanceBatch.isPending;

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto sm:w-[calc(100vw-3rem)] sm:max-w-4xl"><DialogHeader><DialogTitle>{maintenance ? "Corregir trabajo realizado" : "Registrar trabajo realizado"}</DialogTitle><DialogDescription>Inventario conserva únicamente mantenimientos y reparaciones ya realizados.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
    <div className="space-y-3">
      {!maintenance && <div className="grid gap-3 sm:grid-cols-2"><Field label="Instalación"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={facilityId} onChange={(event) => { setFacilityId(event.target.value); setAssetTypeId(""); resetSelection(); }}><option value="">Seleccione una instalación</option>{facilitiesInScope.map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}</select></Field><Field label="Tipo de bien"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={assetTypeId} disabled={!facilityId} onChange={(event) => { setAssetTypeId(event.target.value); resetSelection(); }}><option value="">Seleccione un tipo de bien</option>{(maintenanceTypesQuery.data ?? []).map((type) => <option key={type.id} value={type.id}>{type.nombre}</option>)}</select></Field></div>}
      <div className="rounded-md border"><div className="border-b px-3 py-2 text-sm font-medium">{maintenance ? "Bien inventariable" : "Bienes a registrar"}</div>{maintenance ? <div className="p-3 text-sm">{selectedAssetMissing && `${maintenance.inventoryNumber} · ${maintenance.assetDescription}`}</div> : !facilityId || !assetTypeId ? <p className="p-3 text-sm text-muted-foreground">Seleccione la instalación y el tipo de bien para ver los equipos.</p> : assetsQuery.data?.items.length ? <div className="divide-y">{assetsQuery.data.items.map((asset) => <label key={asset.id} className="flex cursor-pointer items-center gap-3 p-3 text-sm hover:bg-muted/40"><Checkbox checked={selectedAssetIds.includes(asset.id)} onCheckedChange={(checked) => toggleAsset(asset.id, checked === true)} /><span><strong>{asset.inventoryNumber ?? "Sin número"}</strong> · {asset.description}</span></label>)}</div> : <p className="p-3 text-sm text-muted-foreground">No hay bienes para esta instalación y tipo.</p>}{!maintenance && (assetsQuery.data?.total ?? 0) > 20 && <div className="flex items-center justify-between border-t p-3 text-sm"><Button type="button" variant="outline" size="sm" disabled={assetPage === 1} onClick={() => setAssetPage((page) => page - 1)}>Anterior</Button><span>Página {assetPage}</span><Button type="button" variant="outline" size="sm" disabled={assetPage * 20 >= (assetsQuery.data?.total ?? 0)} onClick={() => setAssetPage((page) => page + 1)}>Siguiente</Button></div>}</div>
      {!maintenance && <FieldError message={form.formState.errors.assetId?.message} />}
    </div>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Clase de trabajo" error={form.formState.errors.type?.message}><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("type")}><option value="mantenimiento">Mantenimiento</option><option value="reparacion">Reparación</option></select></Field><Field label="Fecha realizada" error={form.formState.errors.performedDate?.message}><Input type="date" max={new Date().toLocaleDateString("en-CA")} {...form.register("performedDate")} /></Field></div>
    <Field label="Descripción del trabajo" error={form.formState.errors.description?.message}><Textarea rows={3} {...form.register("description")} /></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Proveedor o taller" error={form.formState.errors.provider?.message}><Input {...form.register("provider")} /></Field><Field label={maintenance ? "Costo (opcional)" : "Costo total (opcional)"} error={form.formState.errors.cost?.message}><Input inputMode="decimal" placeholder="0.00" {...form.register("cost")} /></Field></div>
    <Field label="Observaciones (opcional)" error={form.formState.errors.notes?.message}><Textarea rows={3} {...form.register("notes")} /></Field>
    <Field label="Evidencia en OneDrive o SharePoint (opcional)" error={form.formState.errors.evidenceUrl?.message}><Input type="url" placeholder="https://..." {...form.register("evidenceUrl")} /></Field>
    <Button className="w-full" type="submit" disabled={isSaving}>{isSaving ? "Guardando..." : maintenance ? "Guardar cambios" : "Registrar trabajo"}</Button>
  </form></DialogContent></Dialog>;
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}<FieldError message={error} /></div>;
const FieldError = ({ message }: { message?: string }) => message ? <p className="text-xs text-destructive">{message}</p> : null;

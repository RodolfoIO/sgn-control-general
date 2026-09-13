import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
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
  type BulkAssetFormValues,
} from "@/features/inventory/schemas";
import { useRequisicionesQuery } from "@/queries/useRequisicionesQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import {
  useCreateInventoryAssetBatchMutation,
  useInventoryTypesQuery,
} from "@/queries/inventory/useInventoryQuery";
import { getInventoryFacilitiesInScope } from "@/features/inventory/facilityScope";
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
}

export const BulkAssetsDialog = ({
  open,
  onOpenChange,
}: BulkAssetsDialogProps) => {
  const typesQuery = useInventoryTypesQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const collaboratorsQuery = useCollaboratorsQuery();
  const requisitionsQuery = useRequisicionesQuery([]);
  const createBatch = useCreateInventoryAssetBatchMutation();
  const user = useAuthStore((state) => state.user);

  const form = useForm<BulkAssetFormValues>({
    resolver: zodResolver(bulkAssetSchema),
    defaultValues: {
      requisitionKey: "",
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

  const activeTypes = (typesQuery.data ?? []).filter((type) => type.isActive);
  const activeFacilities = getInventoryFacilitiesInScope(facilitiesQuery.data ?? [], user).filter(
    (facility) => facility.es_activo,
  );
  const activeCollaborators = (collaboratorsQuery.data ?? []).filter(
    (collaborator) => collaborator.es_activo,
  );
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

  const onSubmit = async (values: BulkAssetFormValues) => {
    const requisition = requisitionByKey.get(values.requisitionKey);
    if (!requisition) {
      form.setError("requisitionKey", {
        message: "Seleccione una requisición válida",
      });
      return;
    }

    try {
      await createBatch.mutateAsync({
        assetTypeId: values.assetTypeId,
        description: values.description,
        brand: values.brand || undefined,
        model: values.model || undefined,
        isFungible: values.isFungible,
        requisition: {
          displayKey: values.requisitionKey,
          year: requisition.anio,
          globalNumber: requisition.noGlobal,
          correlation: requisition.correlativo,
          action: requisition.accion,
        },
        assets: values.assets.map((asset) => ({
          inventoryNumber: asset.inventoryNumber,
          serialNumber: asset.serialNumber || undefined,
          value: Number(asset.value),
          responsibleId: asset.responsibleId,
          facilityId: asset.facilityId,
        })),
      });
      toast.success(`Se registraron ${values.assets.length} bienes`);
      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar el lote");
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) form.reset();
    onOpenChange(nextOpen);
  };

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
        <form className="space-y-8" onSubmit={form.handleSubmit(onSubmit)}>
          <section className="space-y-5 rounded-xl border bg-muted/20 p-4 sm:p-6">
            <div>
              <h3 className="font-medium">Datos comunes del lote</h3>
              <p className="text-sm text-muted-foreground">
                Esta información se guardará en todos los bienes que agregues.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Requisición" error={form.formState.errors.requisitionKey?.message}>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...form.register("requisitionKey")}>
                  <option value="">Seleccione</option>
                  {requisitions.map((requisition) => {
                    const key = requisition.correlativo ?? `${requisition.noGlobal}-${requisition.anio}`;
                    return <option key={key} value={key}>{key} · {requisition.solicitante}</option>;
                  })}
                </select>
              </Field>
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
          <Button className="w-full" type="submit" disabled={createBatch.isPending}>
            {createBatch.isPending ? "Guardando lote..." : "Guardar lote completo"}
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
    {error && <p className="text-xs text-destructive">{error}</p>}
  </div>
);

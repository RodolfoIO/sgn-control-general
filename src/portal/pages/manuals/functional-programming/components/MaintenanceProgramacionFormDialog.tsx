import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MapPin } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  buildEligibleAreaTree,
  getNodeAreaIds,
  toIsoDateOnly,
  toggleAreaSelection,
  type EligibleAreaNode,
} from "@/features/functionalMaintenance/helpers";
import {
  maintenanceProgramacionFormSchema,
  toMaintenanceProgramacionInput,
  type MaintenanceProgramacionFormValues,
} from "@/features/functionalMaintenance/schemas";
import type {
  MaintenanceCatalogs,
  MaintenanceProgramacion,
} from "@/interfaces/functionalMaintenance.interface";
import {
  useMaintenanceEligibleAreasQuery,
  useMaintenanceResponsiblesQuery,
  useSaveMaintenanceProgramacionMutation,
} from "@/queries/useFunctionalMaintenanceQuery";
import { MaintenanceAreaTree } from "./MaintenanceAreaTree";

interface MaintenanceProgramacionFormDialogProps {
  open: boolean;
  programacion: MaintenanceProgramacion | null;
  catalogs: MaintenanceCatalogs;
  defaultInstallationId: string;
  onOpenChange: (open: boolean) => void;
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

const addDays = (date: Date, amount: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

export const MaintenanceProgramacionFormDialog = ({
  open,
  programacion,
  catalogs,
  defaultInstallationId,
  onOpenChange,
}: MaintenanceProgramacionFormDialogProps) => {
  const isEdit = Boolean(programacion);
  const saveMutation = useSaveMaintenanceProgramacionMutation();
  const form = useForm<MaintenanceProgramacionFormValues>({
    resolver: zodResolver(maintenanceProgramacionFormSchema),
    defaultValues: {
      instalacion_id: "",
      trabajo_id: "",
      responsable_id: "",
      fecha_inicio: "",
      fecha_fin: "",
      observaciones: "",
      areas_ids: [],
    },
  });

  useEffect(() => {
    if (!open) return;

    const installationId = programacion?.instalacion_id ?? defaultInstallationId;
    const installation = catalogs.instalaciones.find(
      (item) => item.id === installationId,
    );
    const today = new Date();

    form.reset({
      instalacion_id: installationId,
      trabajo_id: programacion?.trabajo_id ?? "",
      responsable_id:
        programacion?.responsable_id ?? installation?.administrador_id ?? "",
      fecha_inicio: programacion?.fecha_inicio ?? toIsoDateOnly(today),
      fecha_fin: programacion?.fecha_fin ?? toIsoDateOnly(addDays(today, 7)),
      observaciones: programacion?.observaciones ?? "",
      areas_ids: programacion?.areas.map((area) => area.area_id) ?? [],
    });
    // Solo se reinicia al abrir o cambiar de actividad; los catálogos se leen
    // del estado actual sin provocar reinicios por refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, programacion, defaultInstallationId, form]);

  const instalacionId = useWatch({ control: form.control, name: "instalacion_id" });
  const trabajoId = useWatch({ control: form.control, name: "trabajo_id" });
  const responsableId = useWatch({ control: form.control, name: "responsable_id" });
  const selectedAreas = useWatch({ control: form.control, name: "areas_ids" });
  const selectedAreaSet = useMemo(() => new Set(selectedAreas), [selectedAreas]);

  const responsiblesQuery = useMaintenanceResponsiblesQuery(instalacionId, open);
  const areasQuery = useMaintenanceEligibleAreasQuery(
    instalacionId,
    trabajoId,
    programacion?.id ?? null,
    open,
  );

  const installation = catalogs.instalaciones.find(
    (item) => item.id === instalacionId,
  );

  const workOptions = useMemo(
    () =>
      catalogs.trabajos.filter(
        (work) => work.es_activo || work.id === programacion?.trabajo_id,
      ),
    [catalogs.trabajos, programacion?.trabajo_id],
  );

  const responsibleOptions = useMemo(() => {
    const items = responsiblesQuery.data ?? [];
    if (
      responsableId &&
      !items.some((responsible) => responsible.id === responsableId)
    ) {
      return [
        ...items,
        { id: responsableId, nombre: "Responsable actual", es_activo: true, es_administrador: false },
      ];
    }
    return items;
  }, [responsableId, responsiblesQuery.data]);

  const areaTree = useMemo(
    () => buildEligibleAreaTree(areasQuery.data ?? []),
    [areasQuery.data],
  );

  useEffect(() => {
    // No filtrar mientras la consulta aún no tiene datos: al abrir el diálogo
    // para editar, las áreas guardadas deben conservarse hasta que la RPC
    // confirme cuáles siguen siendo elegibles.
    if (!open || !areasQuery.isSuccess) return;

    const validIds = new Set(
      (areasQuery.data ?? [])
        .filter((area) => area.seleccionable)
        .map((area) => area.id),
    );
    const current = form.getValues("areas_ids");
    const next = current.filter((id) => validIds.has(id));

    if (next.length !== current.length) {
      form.setValue("areas_ids", next, { shouldValidate: true });
    }
  }, [areasQuery.data, areasQuery.isSuccess, form, open]);

  const handleInstallationChange = (value: string) => {
    const nextInstallation = catalogs.instalaciones.find((item) => item.id === value);
    form.setValue("instalacion_id", value, { shouldValidate: true });
    form.setValue("responsable_id", nextInstallation?.administrador_id ?? "", {
      shouldValidate: true,
    });
    form.setValue("areas_ids", [], { shouldValidate: true });
  };

  const handleWorkChange = (value: string) => {
    form.setValue("trabajo_id", value, { shouldValidate: true });
    form.setValue("areas_ids", [], { shouldValidate: true });
  };

  const handleAreaToggle = (node: EligibleAreaNode, checked: boolean) => {
    const next = toggleAreaSelection(node, selectedAreaSet, checked);
    form.setValue("areas_ids", [...next], {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleSelectAll = () => {
    const allIds = [...new Set(areaTree.flatMap(getNodeAreaIds))];
    form.setValue("areas_ids", allIds, { shouldValidate: true, shouldDirty: true });
  };

  const handleSubmit = async (values: MaintenanceProgramacionFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toMaintenanceProgramacionInput(values, programacion?.id ?? null),
      );
      toast.success(
        isEdit
          ? "La actividad fue actualizada correctamente."
          : "La actividad fue programada correctamente.",
      );
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible guardar la actividad de mantenimiento.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar actividad" : "Nueva actividad"}</DialogTitle>
          <DialogDescription>
            {installation?.nombre ?? "Seleccione una instalación"} · El estado se
            calcula automáticamente con la fecha de Guatemala.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="instalacion_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instalación</FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={handleInstallationChange}
                      disabled={isEdit}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione una instalación" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {catalogs.instalaciones
                          .filter((item) => item.es_activo || item.id === field.value)
                          .map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.nombre}
                              {!item.es_activo ? " (inactiva)" : ""}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="trabajo_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Trabajo de mantenimiento</FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={handleWorkChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione un trabajo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {workOptions.length === 0 ? (
                          <SelectItem value="__sin_trabajos__" disabled>
                            No hay trabajos disponibles
                          </SelectItem>
                        ) : (
                          workOptions.map((work) => (
                            <SelectItem key={work.id} value={work.id}>
                              {work.nombre} · {work.tipo_elemento}
                              {!work.es_activo ? " (inactivo)" : ""}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fecha_inicio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de inicio</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fecha_fin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de finalización</FormLabel>
                    <FormControl>
                      <Input type="date" min={form.getValues("fecha_inicio")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="responsable_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Responsable</FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={!instalacionId || responsiblesQuery.isLoading}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            responsiblesQuery.isLoading
                              ? "Cargando responsables..."
                              : "Seleccione un responsable"
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {responsibleOptions.map((responsible) => (
                        <SelectItem key={responsible.id} value={responsible.id}>
                          {responsible.nombre}
                          {responsible.es_administrador
                            ? " · Administrador de la instalación"
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="areas_ids"
              render={() => (
                <FormItem>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <FormLabel>Áreas incluidas</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Solo se muestran áreas con elementos activos del tipo{" "}
                        {catalogs.trabajos.find((work) => work.id === trabajoId)
                          ?.tipo_elemento ?? "seleccionado"}
                        . Los conteos consideran únicamente elementos activos.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {selectedAreas.length} área
                        {selectedAreas.length === 1 ? "" : "s"} seleccionada
                        {selectedAreas.length === 1 ? "" : "s"}
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleSelectAll}
                        disabled={areaTree.length === 0 || saveMutation.isPending}
                      >
                        Seleccionar todas
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          form.setValue("areas_ids", [], { shouldValidate: true })
                        }
                        disabled={selectedAreas.length === 0 || saveMutation.isPending}
                      >
                        Limpiar
                      </Button>
                    </div>
                  </div>

                  {!instalacionId || !trabajoId ? (
                    <p className="flex items-center gap-2 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                      <MapPin className="size-4" />
                      Seleccione una instalación y un trabajo para consultar las áreas
                      elegibles.
                    </p>
                  ) : areasQuery.isLoading ? (
                    <div className="space-y-2 rounded-lg border p-3">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : areasQuery.isError ? (
                    <p className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                      {getErrorMessage(areasQuery.error)}
                    </p>
                  ) : (
                    <MaintenanceAreaTree
                      nodes={areaTree}
                      selected={selectedAreaSet}
                      onToggle={handleAreaToggle}
                      disabled={saveMutation.isPending}
                    />
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="observaciones"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Observaciones</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      maxLength={3000}
                      placeholder="Detalle relevante para ejecutar la actividad."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saveMutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                {isEdit ? "Guardar cambios" : "Programar actividad"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

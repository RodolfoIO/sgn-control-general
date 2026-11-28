import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  facilityAreaFormSchema,
  toFacilityAreaInput,
  type FacilityAreaFormValues,
} from "@/features/facilityAreas/schemas";
import { getDescendantIds } from "@/features/facilityAreas/helpers";
import type {
  AreaCatalogs,
  FacilityArea,
} from "@/interfaces/facilityAreas.interface";
import { useSaveFacilityAreaMutation } from "@/queries/useFacilityAreasQuery";

interface AreaFormDialogProps {
  open: boolean;
  area: FacilityArea | null;
  areas: FacilityArea[];
  installationId: string;
  installationName: string;
  initialParentId: string | null;
  catalogs: AreaCatalogs;
  onOpenChange: (open: boolean) => void;
}

const NONE = "__sin_padre__";

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const AreaFormDialog = ({
  open,
  area,
  areas,
  installationId,
  installationName,
  initialParentId,
  catalogs,
  onOpenChange,
}: AreaFormDialogProps) => {
  const saveMutation = useSaveFacilityAreaMutation();
  const form = useForm<FacilityAreaFormValues>({
    resolver: zodResolver(facilityAreaFormSchema),
    defaultValues: {
      area_padre_id: "",
      tipo_area_id: "",
      nombre: "",
      notas: "",
      deportes_ids: [],
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      area_padre_id: area?.area_padre_id ?? initialParentId ?? "",
      tipo_area_id: area?.tipo_area_id ?? "",
      nombre: area?.nombre ?? "",
      notas: area?.notas ?? "",
      deportes_ids: area?.deportes.map((sport) => sport.id) ?? [],
    });
  }, [area, form, initialParentId, open]);

  const selectedSports = useWatch({ control: form.control, name: "deportes_ids" });
  const selectedSportIds = useMemo(() => new Set(selectedSports), [selectedSports]);
  const editingTypeInactive = Boolean(area && !area.tipo_area_es_activo);

  const parentOptions = useMemo(() => {
    const excluded = area ? getDescendantIds(areas, area.id) : new Set<string>();
    if (area) excluded.add(area.id);

    return areas.filter(
      (candidate) =>
        !excluded.has(candidate.id) &&
        (candidate.es_activo || candidate.id === area?.area_padre_id),
    );
  }, [area, areas]);

  const sportOptions = useMemo(
    () => catalogs.deportes
      .filter((sport) => sport.es_activo || selectedSportIds.has(sport.id))
      .sort((left, right) =>
        left.nombre.localeCompare(right.nombre, "es", { sensitivity: "base" }),
      ),
    [catalogs.deportes, selectedSportIds],
  );

  const typeOptions = useMemo(
    () => catalogs.tipos_area.filter(
      (type) => type.es_activo || type.id === area?.tipo_area_id,
    ),
    [area?.tipo_area_id, catalogs.tipos_area],
  );

  const toggleSport = (sportId: number) => {
    const next = selectedSportIds.has(sportId)
      ? selectedSports.filter((id) => id !== sportId)
      : [...selectedSports, sportId];
    form.setValue("deportes_ids", next, { shouldValidate: true, shouldDirty: true });
  };

  const handleSubmit = async (values: FacilityAreaFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toFacilityAreaInput(values, area?.id ?? null, installationId),
      );
      toast.success(area ? "El área fue actualizada correctamente." : "El área fue creada correctamente.");
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible guardar el área.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{area ? "Editar área" : "Agregar área"}</DialogTitle>
          <DialogDescription>
            {installationName} · Configure la jerarquía, el tipo y los deportes del área.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="nombre"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Nombre del área</FormLabel>
                    <FormControl>
                      <Input {...field} maxLength={160} placeholder="Ej. Gimnasio Polideportivo Aurelio Falabella Monterroso" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tipo_area_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de área</FormLabel>
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione un tipo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {typeOptions.map((type) => (
                          <SelectItem key={type.id} value={type.id}>
                            {type.nombre}{!type.es_activo ? " (inactivo)" : ""}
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
                name="area_padre_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Área padre</FormLabel>
                    <Select
                      value={field.value || NONE}
                      onValueChange={(value) => field.onChange(value === NONE ? "" : value)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione el área padre" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>Sin área padre</SelectItem>
                        {parentOptions.map((parent) => (
                          <SelectItem key={parent.id} value={parent.id}>
                            {parent.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {editingTypeInactive && (
              <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
                El tipo actual está inactivo. Se conservará si no selecciona otro.
              </p>
            )}

            <FormField
              control={form.control}
              name="deportes_ids"
              render={() => (
                <FormItem>
                  <FormLabel>Deportes del área</FormLabel>
                  <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                    {sportOptions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No hay deportes disponibles.</p>
                    ) : sportOptions.map((sport) => {
                      const selected = selectedSportIds.has(sport.id);
                      return (
                        <button key={sport.id} type="button" onClick={() => toggleSport(sport.id)}>
                          <Badge
                            variant={selected ? "default" : "outline"}
                            className="cursor-pointer px-3 py-1"
                          >
                            {sport.nombre}{!sport.es_activo ? " (inactivo)" : ""}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={4} maxLength={2000} placeholder="Observaciones del área" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                {area ? "Guardar cambios" : "Crear área"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

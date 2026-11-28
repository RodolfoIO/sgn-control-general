import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  areaElementFormSchema,
  toAreaElementInput,
  type AreaElementFormValues,
} from "@/features/facilityAreas/schemas";
import type {
  AreaCatalogs,
  AreaElement,
  FacilityArea,
} from "@/interfaces/facilityAreas.interface";
import { useSaveAreaElementMutation } from "@/queries/useFacilityAreasQuery";

interface AreaElementDialogProps {
  open: boolean;
  area: FacilityArea;
  categoryId: string;
  element: AreaElement | null;
  catalogs: AreaCatalogs;
  onOpenChange: (open: boolean) => void;
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const AreaElementDialog = ({
  open,
  area,
  categoryId,
  element,
  catalogs,
  onOpenChange,
}: AreaElementDialogProps) => {
  const saveMutation = useSaveAreaElementMutation();
  const form = useForm<AreaElementFormValues>({
    resolver: zodResolver(areaElementFormSchema),
    defaultValues: {
      tipo_elemento_id: "",
      cantidad: 1,
      potencia_watts: "",
      largo_m: "",
      ancho_m: "",
      codigo_insumo: "",
      codigo_presentacion: "",
      notas: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      tipo_elemento_id: element?.tipo_elemento_id ?? "",
      cantidad: element?.cantidad ?? 1,
      potencia_watts: element?.potencia_watts?.toString() ?? "",
      largo_m: element?.largo_m?.toString() ?? "",
      ancho_m: element?.ancho_m?.toString() ?? "",
      codigo_insumo: element?.codigo_insumo ?? "",
      codigo_presentacion: element?.codigo_presentacion ?? "",
      notas: element?.notas ?? "",
    });
  }, [element, form, open]);

  const category = catalogs.categorias_elemento.find((item) => item.id === categoryId);
  const showCodes = category?.codigo === "instalaciones_equipamiento";
  const groupedTypes = useMemo(
    () => catalogs.subcategorias_elemento
      .filter(
        (subcategory) =>
          subcategory.categoria_id === categoryId
          && (subcategory.es_activo || subcategory.id === element?.subcategoria_id),
      )
      .sort((a, b) => a.orden - b.orden)
      .map((subcategory) => ({
        subcategory,
        types: catalogs.tipos_elemento
          .filter(
            (type) =>
              type.subcategoria_id === subcategory.id &&
              (type.es_activo || type.id === element?.tipo_elemento_id),
          )
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      }))
      .filter((group) => group.types.length > 0),
    [
      catalogs.subcategorias_elemento,
      catalogs.tipos_elemento,
      categoryId,
      element?.subcategoria_id,
      element?.tipo_elemento_id,
    ],
  );

  const handleSubmit = async (values: AreaElementFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toAreaElementInput(
          showCodes
            ? values
            : { ...values, codigo_insumo: "", codigo_presentacion: "" },
          element?.id ?? null,
          area.id,
        ),
      );
      toast.success(element ? "El elemento fue actualizado correctamente." : "El elemento fue agregado correctamente.");
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible guardar el elemento.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {element
              ? "Editar elemento"
              : category?.codigo === "instalaciones_equipamiento"
                ? "Agregar instalación o equipamiento"
                : "Agregar elemento arquitectónico"}
          </DialogTitle>
          <DialogDescription>
            {area.nombre} · {category?.nombre ?? "Categoría de elementos"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
            <FormField
              control={form.control}
              name="tipo_elemento_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Elemento</FormLabel>
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione categoría, subcategoría y elemento" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {groupedTypes.map(({ subcategory, types }) => (
                        <SelectGroup key={subcategory.id}>
                          <SelectLabel>
                            {subcategory.nombre}
                            {!subcategory.es_activo ? " (subcategoría inactiva)" : ""}
                          </SelectLabel>
                          {types.map((type) => (
                            <SelectItem key={type.id} value={type.id} className="pl-6">
                              {type.nombre}
                              {type.aplicacion_arquitectonica ? ` · ${applicationLabel(type.aplicacion_arquitectonica)}` : ""}
                              {!type.es_activo ? " (inactivo)" : ""}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="cantidad"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cantidad</FormLabel>
                    <FormControl>
                      <Input
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        type="number"
                        min="1"
                        step="1"
                        value={Number.isNaN(field.value) ? "" : field.value}
                        onChange={(event) => field.onChange(event.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="potencia_watts"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Potencia por unidad (W)</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min="0.01" step="0.01" placeholder="Opcional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="largo_m"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Largo (m)</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min="0.01" step="0.01" placeholder="Opcional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ancho_m"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ancho (m)</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min="0.01" step="0.01" placeholder="Opcional para pasillos" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {showCodes && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="codigo_insumo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Código de insumo</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={80} placeholder="Opcional" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="codigo_presentacion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Código de presentación</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={80} placeholder="Opcional" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <FormField
              control={form.control}
              name="notas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} maxLength={2000} placeholder="Ubicación, estado o detalle técnico" />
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
                {element ? "Guardar cambios" : "Agregar elemento"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const applicationLabel = (application: string) => {
  switch (application) {
    case "piso": return "Piso";
    case "pared": return "Pared";
    case "techo": return "Techo";
    default: return "Otro";
  }
};

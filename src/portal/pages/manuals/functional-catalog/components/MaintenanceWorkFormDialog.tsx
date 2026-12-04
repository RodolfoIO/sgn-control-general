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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  maintenanceWorkFormSchema,
  toMaintenanceWorkInput,
  type MaintenanceWorkFormValues,
} from "@/features/functionalMaintenance/schemas";
import type {
  MaintenanceCatalogs,
  MaintenanceWork,
} from "@/interfaces/functionalMaintenance.interface";
import { useSaveMaintenanceWorkMutation } from "@/queries/useFunctionalMaintenanceQuery";

interface MaintenanceWorkFormDialogProps {
  open: boolean;
  trabajo: MaintenanceWork | null;
  catalogs: MaintenanceCatalogs;
  onOpenChange: (open: boolean) => void;
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const MaintenanceWorkFormDialog = ({
  open,
  trabajo,
  catalogs,
  onOpenChange,
}: MaintenanceWorkFormDialogProps) => {
  const saveMutation = useSaveMaintenanceWorkMutation();
  const form = useForm<MaintenanceWorkFormValues>({
    resolver: zodResolver(maintenanceWorkFormSchema),
    defaultValues: {
      nombre: "",
      descripcion: "",
      tipo_elemento_id: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      nombre: trabajo?.nombre ?? "",
      descripcion: trabajo?.descripcion ?? "",
      tipo_elemento_id: trabajo?.tipo_elemento_id ?? "",
    });
  }, [form, open, trabajo]);

  const typeOptions = useMemo(() => {
    const categories = new Map(
      catalogs.categorias.map((category) => [category.id, category]),
    );
    const subcategories = new Map(
      catalogs.subcategorias.map((subcategory) => [subcategory.id, subcategory]),
    );

    return catalogs.tipos_elemento
      .filter(
        (type) => type.es_activo || type.id === trabajo?.tipo_elemento_id,
      )
      .map((type) => {
        const subcategory = subcategories.get(type.subcategoria_id);
        const category = subcategory
          ? categories.get(subcategory.categoria_id)
          : undefined;

        return {
          type,
          categoryOrder: category?.orden ?? 0,
          subcategoryOrder: subcategory?.orden ?? 0,
          label: [category?.nombre, subcategory?.nombre, type.nombre]
            .filter(Boolean)
            .join(" › "),
        };
      })
      .sort(
        (left, right) =>
          left.categoryOrder - right.categoryOrder ||
          left.subcategoryOrder - right.subcategoryOrder ||
          left.type.nombre.localeCompare(right.type.nombre, "es", {
            sensitivity: "base",
          }),
      );
  }, [catalogs.categorias, catalogs.subcategorias, catalogs.tipos_elemento, trabajo?.tipo_elemento_id]);

  const handleSubmit = async (values: MaintenanceWorkFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toMaintenanceWorkInput(values, trabajo?.id ?? null),
      );
      toast.success(
        trabajo
          ? "El trabajo de mantenimiento fue actualizado."
          : "El trabajo de mantenimiento fue creado.",
      );
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible guardar el trabajo de mantenimiento.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {trabajo ? "Editar trabajo de mantenimiento" : "Nuevo trabajo de mantenimiento"}
          </DialogTitle>
          <DialogDescription>
            Cada trabajo se asocia a un único tipo de elemento del catálogo de áreas.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="nombre"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={160}
                      placeholder="Ej. Limpieza de luminarias"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tipo_elemento_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo de elemento</FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione un tipo de elemento" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {typeOptions.length === 0 ? (
                        <SelectItem value="__sin_tipos__" disabled>
                          No hay tipos de elemento disponibles
                        </SelectItem>
                      ) : (
                        typeOptions.map(({ type, label }) => (
                          <SelectItem key={type.id} value={type.id}>
                            {label}
                            {!type.es_activo ? " (inactivo)" : ""}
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
              name="descripcion"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={2000}
                      placeholder="Alcance, criterios o frecuencia sugerida del trabajo."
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
                {saveMutation.isPending && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                {trabajo ? "Guardar cambios" : "Crear trabajo"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

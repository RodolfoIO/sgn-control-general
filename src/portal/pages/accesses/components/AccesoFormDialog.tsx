import { useEffect, useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { TagInput } from "@/components/TagInput";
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
  ACCESO_LIMITS,
  accesoFormSchema,
  toAccesoFormInput,
  toAccesoFormValues,
  type AccesoFormValues,
} from "@/features/accesses/schemas";
import type {
  Acceso,
  AccesoCatalogos,
} from "@/interfaces/buttonAccess.interface";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { useSaveAccesoMutation } from "@/queries/useAccesosQuery";
import { RoleAreaChecklist } from "./RoleAreaChecklist";

interface AccesoFormDialogProps {
  open: boolean;
  acceso: Acceso | null;
  catalogs: AccesoCatalogos;
  onOpenChange: (open: boolean) => void;
}

export const AccesoFormDialog = ({
  open,
  acceso,
  catalogs,
  onOpenChange,
}: AccesoFormDialogProps) => {
  const coordinacionesId = useId();
  const saveMutation = useSaveAccesoMutation();
  const form = useForm<AccesoFormValues>({
    resolver: zodResolver(accesoFormSchema),
    defaultValues: toAccesoFormValues(acceso),
  });

  useEffect(() => {
    if (open) {
      form.reset(toAccesoFormValues(acceso));
    }
  }, [acceso, form, open]);

  const handleSubmit = async (values: AccesoFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toAccesoFormInput(values, acceso?.id ?? null),
      );
      toast.success(
        acceso
          ? "El acceso fue actualizado correctamente."
          : "El acceso fue creado correctamente.",
      );
      onOpenChange(false);
    } catch (error) {
      const message = getErrorMessage(error, "Intente nuevamente.");
      const lower = message.toLocaleLowerCase("es");

      if (lower.includes("nombre")) {
        form.setError("nombre", { message });
      } else if (lower.includes("enlace") || lower.includes("url")) {
        form.setError("enlace", { message });
      } else if (lower.includes("coordinaci")) {
        form.setError("coordinacion", { message });
      } else if (lower.includes("rol")) {
        form.setError("roles_autorizados", { message });
      } else if (lower.includes("área") || lower.includes("area")) {
        form.setError("areas_autorizadas", { message });
      } else if (lower.includes("etiqueta")) {
        form.setError("etiquetas", { message });
      }

      toast.error("No fue posible guardar el acceso.", {
        description: message,
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (saveMutation.isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {acceso ? "Editar acceso" : "Agregar acceso"}
          </DialogTitle>
          <DialogDescription>
            Defina el enlace y los roles o áreas que podrán verlo en la
            cuadrícula de accesos.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            className="space-y-6"
            onSubmit={form.handleSubmit(handleSubmit)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="nombre"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Nombre</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={ACCESO_LIMITS.nombre}
                        placeholder="Ej. Control de ingresos"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="enlace"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Enlace</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="url"
                        maxLength={ACCESO_LIMITS.enlace}
                        placeholder="https://..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="coordinacion"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Coordinación</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={ACCESO_LIMITS.coordinacion}
                        list={coordinacionesId}
                        placeholder="Ej. Subgerencia de Gestión Nacional"
                      />
                    </FormControl>
                    <datalist id={coordinacionesId}>
                      {catalogs.coordinaciones.map((coordinacion) => (
                        <option key={coordinacion} value={coordinacion} />
                      ))}
                    </datalist>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="etiquetas"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Etiquetas</FormLabel>
                    <FormControl>
                      <TagInput
                        value={field.value ?? []}
                        onChange={field.onChange}
                        maxTags={ACCESO_LIMITS.etiquetas}
                        maxLength={ACCESO_LIMITS.etiqueta}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <FormField
                control={form.control}
                name="roles_autorizados"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <RoleAreaChecklist
                        title="Roles autorizados"
                        options={catalogs.roles}
                        value={field.value ?? []}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="areas_autorizadas"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <RoleAreaChecklist
                        title="Áreas autorizadas"
                        options={catalogs.areas}
                        value={field.value ?? []}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {acceso ? "Guardar cambios" : "Crear acceso"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

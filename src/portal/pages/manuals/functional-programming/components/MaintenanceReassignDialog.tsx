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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  maintenanceReassignFormSchema,
  toMaintenanceReassignInput,
  type MaintenanceReassignFormValues,
} from "@/features/functionalMaintenance/schemas";
import type { MaintenanceProgramacion } from "@/interfaces/functionalMaintenance.interface";
import {
  useChangeMaintenanceResponsibleMutation,
  useMaintenanceResponsiblesQuery,
} from "@/queries/useFunctionalMaintenanceQuery";

interface MaintenanceReassignDialogProps {
  open: boolean;
  programacion: MaintenanceProgramacion | null;
  onOpenChange: (open: boolean) => void;
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const MaintenanceReassignDialog = ({
  open,
  programacion,
  onOpenChange,
}: MaintenanceReassignDialogProps) => {
  const changeMutation = useChangeMaintenanceResponsibleMutation();
  const responsiblesQuery = useMaintenanceResponsiblesQuery(
    programacion?.instalacion_id ?? "",
    open,
  );
  const form = useForm<MaintenanceReassignFormValues>({
    resolver: zodResolver(maintenanceReassignFormSchema),
    defaultValues: {
      responsable_id: "",
      motivo: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      responsable_id: programacion?.responsable_id ?? "",
      motivo: "",
    });
  }, [form, open, programacion?.responsable_id]);

  const options = useMemo(() => {
    const items = responsiblesQuery.data ?? [];
    if (
      programacion &&
      !items.some((item) => item.id === programacion.responsable_id)
    ) {
      return [
        ...items,
        {
          id: programacion.responsable_id,
          nombre: programacion.responsable_nombre,
          es_activo: false,
          es_administrador: false,
        },
      ];
    }
    return items;
  }, [programacion, responsiblesQuery.data]);

  const handleSubmit = async (values: MaintenanceReassignFormValues) => {
    if (!programacion) return;

    try {
      await changeMutation.mutateAsync(
        toMaintenanceReassignInput(values, programacion.id),
      );
      toast.success("El responsable fue actualizado correctamente.");
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible reasignar la actividad.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reasignar responsable</DialogTitle>
          <DialogDescription>
            {programacion
              ? `${programacion.trabajo_nombre} · Responsable actual: ${programacion.responsable_nombre}`
              : "Seleccione el nuevo responsable de la actividad."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="responsable_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nuevo responsable</FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={responsiblesQuery.isLoading}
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
                      {options.map((responsible) => (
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
              name="motivo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      maxLength={500}
                      placeholder="Indique el motivo de la reasignación."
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
                disabled={changeMutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={changeMutation.isPending}>
                {changeMutation.isPending && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                Guardar responsable
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

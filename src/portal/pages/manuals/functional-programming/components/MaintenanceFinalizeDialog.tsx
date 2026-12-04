import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Loader2 } from "lucide-react";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  maintenanceFinalizeFormSchema,
  toMaintenanceFinalizeInput,
  type MaintenanceFinalizeFormValues,
} from "@/features/functionalMaintenance/schemas";
import { formatDateOnly } from "@/features/functionalMaintenance/helpers";
import type { MaintenanceProgramacion } from "@/interfaces/functionalMaintenance.interface";
import { useFinalizeMaintenanceProgramacionMutation } from "@/queries/useFunctionalMaintenanceQuery";

interface MaintenanceFinalizeDialogProps {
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

export const MaintenanceFinalizeDialog = ({
  open,
  programacion,
  onOpenChange,
}: MaintenanceFinalizeDialogProps) => {
  const finalizeMutation = useFinalizeMaintenanceProgramacionMutation();
  const form = useForm<MaintenanceFinalizeFormValues>({
    resolver: zodResolver(maintenanceFinalizeFormSchema),
    defaultValues: {
      descripcion: "",
      evidencia_url: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({ descripcion: "", evidencia_url: "" });
  }, [form, open]);

  const handleSubmit = async (values: MaintenanceFinalizeFormValues) => {
    if (!programacion) return;

    try {
      await finalizeMutation.mutateAsync(
        toMaintenanceFinalizeInput(values, programacion.id),
      );
      toast.success("La actividad fue finalizada correctamente.");
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible finalizar la actividad.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Finalizar actividad</DialogTitle>
          <DialogDescription>
            {programacion
              ? `${programacion.trabajo_nombre} · ${programacion.instalacion_nombre} · ${formatDateOnly(programacion.fecha_fin)}`
              : "Registre el trabajo realizado y la evidencia."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="descripcion"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trabajo realizado</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={3000}
                      placeholder="Describa las actividades ejecutadas, hallazgos y resultados."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="evidencia_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Enlace de evidencia en OneDrive</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="url"
                      placeholder="https://1drv.ms/... o https://suinstalacion.sharepoint.com/..."
                    />
                  </FormControl>
                  <FormDescription className="flex items-center gap-1.5">
                    <ExternalLink className="size-3.5" />
                    Se aceptan enlaces de 1drv.ms, onedrive.live.com y sharepoint.com.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={finalizeMutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={finalizeMutation.isPending}>
                {finalizeMutation.isPending && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                Finalizar actividad
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

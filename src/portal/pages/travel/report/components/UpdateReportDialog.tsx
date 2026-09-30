import { z } from "zod";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateInformFacilityReportMutation } from "@/queries/travels/useTravelsQuery";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TravelInformReport } from "@/interfaces/travels/travelInforms.interface";
import { toast } from "sonner";
import { useEffect } from "react";
import {
  EDITABLE_REPORT_STATUSES,
  toEditableReportStatus,
} from "../../helpers/reportStatus";
import { getEvidenceUrlError } from "@/helpers/normalizeEvidenceUrl";

const priority = ["baja", "media", "alta", "urgente"] as const;

const reportType = [
  "deficiencia",
  "observacion",
  "oportunidad de mejora",
  "punto a favor",
] as const;

const updateReportSchema = z.object({
  id: z.string(),
  informe_instalacion_id: z.string(),
  tipo_reporte: z.enum(reportType),
  prioridad: z.enum(priority),
  descripcion: z.string(),
  estado: z.enum(EDITABLE_REPORT_STATUSES),
  observacion: z.string().optional(),
  fecha_inicio: z.string().optional(),
  fecha_fin: z.string().optional(),
  url_imagen: z.string().optional().refine((value) => !getEvidenceUrlError(value), {
    message: "La evidencia debe ser un enlace de OneDrive o SharePoint.",
  }),
});

type UpdateReportForm = z.infer<typeof updateReportSchema>;

interface Props {
  report: TravelInformReport;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const UpdateReportDialog = ({ report, open, setOpen }: Props) => {
  const { mutateAsync, isPending } = useUpdateInformFacilityReportMutation();
  const form = useForm<UpdateReportForm>({
    resolver: zodResolver(updateReportSchema),
    defaultValues: {
      ...report,
      estado: toEditableReportStatus(report.estado),
      observacion: report.observacion ?? "",
      fecha_inicio: report.fecha_inicio ?? "",
      fecha_fin: report.fecha_fin ?? "",
      url_imagen: report.url_imagen ?? "",
    },
  });
  const watch_url_imgen = useWatch({
    control: form.control,
    name: "url_imagen",
  });
  useEffect(() => {
    if (open) {
      form.reset({
        ...report,
        estado: toEditableReportStatus(report.estado),
        observacion: report.observacion ?? "",
        fecha_inicio: report.fecha_inicio ?? "",
        fecha_fin: report.fecha_fin ?? "",
        url_imagen: report.url_imagen ?? "",
      });
    }
  }, [form, open, report]);

  const handleSave = async (data: UpdateReportForm) => {
    try {
      await mutateAsync(data);
      toast("Reporte actualizado correctamente");
      setOpen(false);
    } catch (error) {
      console.error("Error al actualizar el reporte:", error);
      toast.error("No fue posible actualizar el reporte");
    }
  };
  
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      form.reset();
    }
    setOpen(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Actualizar reporte</DialogTitle>
          <DialogDescription>
            Formulario para actualizar reportes al informe de visita
          </DialogDescription>
        </DialogHeader>
        <ScrollArea>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSave)}
              className="grid grid-cols-2 gap-2"
            >
              <div className="space-y-4">
                <div>
                  <FormField
                    control={form.control}
                    name="descripcion"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Descripcion</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            placeholder="Descripcion breve de lo requerido"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="tipo_reporte"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Tipo de reporte</FormLabel>

                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Seleccione el tipo de reporte" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {reportType.map((t) => (
                              <SelectItem
                                className="capitalize"
                                key={t}
                                value={t}
                              >
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="estado"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estado</FormLabel>

                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Seleccione el estado" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {EDITABLE_REPORT_STATUSES.map((t) => (
                              <SelectItem
                                className="capitalize"
                                key={t}
                                value={t}
                              >
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="prioridad"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prioridad</FormLabel>

                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Seleccione la prioridad" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {priority.map((t) => (
                              <SelectItem
                                className="capitalize"
                                key={t}
                                value={t}
                              >
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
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
                        <FormLabel>Fecha de fin</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="observacion"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Observaciones</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Escribe una descripción..."
                            className="min-h-16"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="url_imagen"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Imagen de referencia</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          placeholder="URL de OneDrive"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {watch_url_imgen && (
                  <img
                    src={`${watch_url_imgen.split("?")[0]}?download=1`}
                    className="rounded-xl"
                  />
                )}
              </div>

              <Button
                className="w-full col-span-2"
                type="submit"
                disabled={!form.formState.isDirty || isPending}
              >
                {isPending ? "Actualizando..." : "Actualizar reporte"}
              </Button>
            </form>
          </Form>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default UpdateReportDialog;

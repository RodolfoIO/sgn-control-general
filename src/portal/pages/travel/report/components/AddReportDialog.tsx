import { z } from "zod";
import { useForm } from "react-hook-form";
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

const newReportSchema = z.object({
  tipo_reporte: z.string(),
  prioridad: z.string(),
  descripcion: z.string(),
  observacion: z.string().optional(),
  fecha_inicio: z.string().optional(),
  fecha_fin: z.string(),
  estado: z.string(),
});

type NewReportForm = z.infer<typeof newReportSchema>;

interface Props {
  informeInstalacionId: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  fechaInicio: string;
}
const priority = ["baja", "media", "alta", "urgente"];

const reportType = [
  "deficiencia",
  "observacion",
  "oportunidad de mejora",
  "punto a favor",
];

const reportStatus = [
  "pendiente",
  "en curso",
  "en ejecucion",
  "finalizada",
  "fuera de tiempo",
];

const AddReportDialog = ({
  informeInstalacionId,
  open,
  setOpen,
}: Props) => {
  const form = useForm<NewReportForm>({
    resolver: zodResolver(newReportSchema),
    defaultValues: {
      tipo_reporte: "",
      prioridad: "",
      descripcion: "",
      observacion: "",
      fecha_inicio: "",
      fecha_fin: "",
      estado: "",
    },
  });
  const handleSave = (data: NewReportForm) => {
    console.log(data);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nuevo reporte</DialogTitle>
          <DialogDescription>
            Formulario para agregar reportes al informe de
            visita
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSave)}
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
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
                    defaultValue={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione el tipo de reporte" />
                      </SelectTrigger>
                    </FormControl>

                    <SelectContent>
                      {reportType.map((t) => (
                        <SelectItem className="capitalize" key={t} value={t}>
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
                    defaultValue={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione el estado" />
                      </SelectTrigger>
                    </FormControl>

                    <SelectContent>
                      {reportStatus.map((t) => (
                        <SelectItem className="capitalize" key={t} value={t}>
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
                    defaultValue={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione la prioridad" />
                      </SelectTrigger>
                    </FormControl>

                    <SelectContent>
                      {priority.map((t) => (
                        <SelectItem className="capitalize" key={t} value={t}>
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

            <Button className="w-full col-span-2" type="submit">
              Crear reporte
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AddReportDialog;

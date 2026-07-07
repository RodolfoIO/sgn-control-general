import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import Field from "../Field";
import SectionCard from "../SectionCard";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import { handleDate, toInputDate } from "@/lib/handleDate";

const schema = z.object({
  nombres: z.string().min(1, "Requerido"),
  apellidos: z.string().min(1, "Requerido"),
  fecha_nacimiento: z.string().min(1, "Requerido"),
  lugar_nacimiento: z.string().min(1, "Requerido"),
  es_femenino: z.boolean(),
  dpi: z.string().min(1, "Requerido"),
  nit: z.string().min(1, "Requerido"),
  estado_civil: z.enum(["soltero", "casado", "divorciado", "viudo", "unido"]),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  data: Collaborator;
  canEdit?: boolean;
  onSave: (data: Partial<Collaborator>) => void;
}

export default function PersonalSection({ data, canEdit, onSave }: Props) {
  const [open, setOpen] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nombres: data.nombres,
      apellidos: data.apellidos,
      fecha_nacimiento: String(data.fecha_nacimiento),
      lugar_nacimiento: data.lugar_nacimiento,
      es_femenino: data.es_femenino,
      dpi: data.dpi,
      nit: data.nit,
      estado_civil: data.estado_civil,
    },
  });

  const handleOpen = () => {
    form.reset(data);
    setOpen(true);
  };

  const handleSubmit = (values: Partial<Collaborator>) => {
    onSave(values);
    setOpen(false);
    toast("Información personal actualizada.");
  };

  return (
    <>
      <SectionCard title="Información Personal" onEdit={handleOpen} canEdit={canEdit}>
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Field label="Nombres" value={data.nombres} />
          <Field label="Apellidos" value={data.apellidos} />
          <Field
            label="Fecha de Nacimiento"
            value={handleDate(data.fecha_nacimiento)}
          />
          <Field label="Lugar de nacimiento" value={data.lugar_nacimiento} />
          <Field
            label="Género"
            value={data.es_femenino ? "Femenino" : "Masculino"}
          />
          <Field label="DPI" value={data.dpi} />
          <Field label="NIT" value={data.nit} />
          <Field label="Estado Civil" value={data.estado_civil} capitalize />
        </div>
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Editar Información Personal</DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="nombres"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Nombres</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="apellidos"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Apellidos</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="fecha_nacimiento"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha de Nacimiento</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          value={toInputDate(field.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="es_femenino"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Género</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={String(field.value)}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccionar estado civil" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="false">Masculino</SelectItem>
                          <SelectItem value="true">Femenino</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dpi"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>DPI</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>NIT</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lugar_nacimiento"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lugar de nacimiento</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="estado_civil"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado Civil</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccionar" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="soltero">Soltero/a</SelectItem>
                          <SelectItem value="casado">Casado/a</SelectItem>
                          <SelectItem value="divorciado">
                            Divorciado/a
                          </SelectItem>
                          <SelectItem value="viudo">Viudo/a</SelectItem>
                          <SelectItem value="unido">Unido/a</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit">Guardar</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}

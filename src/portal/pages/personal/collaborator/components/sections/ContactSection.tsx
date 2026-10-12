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
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "sonner";
import Field from "../Field";
import SectionCard from "../SectionCard";
import type { Contacto } from "@/interfaces/personal/collaborator.interface";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const optionalEmail = z
  .string()
  .email("Ingresa un correo válido.")
  .or(z.literal(""))
  .optional()
  .default("");

const schema = z.object({
  correo_personal: optionalEmail,
  telefono_personal: z.string().optional().default(""),
  direccion: z.string().optional().default(""),
  municipio: z.string().optional().default(""),
  departamento: z.string().optional().default(""),
  correo_institucional: optionalEmail,
  telefono_institucional: z.string().optional().default(""),
});
type FormValues = z.output<typeof schema>;

const getFormValues = (data?: Contacto | null): FormValues => ({
  correo_personal: data?.correo_personal ?? "",
  telefono_personal: data?.telefono_personal ?? "",
  direccion: data?.direccion ?? "",
  municipio: data?.municipio ?? "",
  departamento: data?.departamento ?? "",
  correo_institucional: data?.correo_institucional ?? "",
  telefono_institucional: data?.telefono_institucional ?? "",
});

interface Props {
  data: Contacto | null;
  canEdit?: boolean;
  onSave: (data: Partial<Contacto>) => Promise<void>;
}

export default function ContactSection({ data, canEdit, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const form = useForm<z.input<typeof schema>, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: getFormValues(data),
  });
  const handleOpen = () => {
    form.reset(getFormValues(data));
    setOpen(true);
  };

  const handleSubmit = async (values: FormValues) => {
    try {
      await onSave({
        ...values,
        ...(data?.id ? { id: data.id } : {}),
      });
      setOpen(false);
      toast.success("Información de contacto guardada.");
    } catch (error) {
      const description =
        error instanceof Error
          ? error.message
          : error && typeof error === "object" && "message" in error
            ? String(error.message)
            : "Intenta nuevamente.";
      toast.error("No se pudo guardar la información de contacto.", {
        description,
      });
    }
  };

  return (
    <>
      <SectionCard title="Contacto" onEdit={handleOpen} canEdit={canEdit}>
        <div className="grid grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-6">
          <Field label="Correo personal" value={data?.correo_personal ?? ""} />
          <Field
            label="Teléfono personal"
            value={data?.telefono_personal ?? ""}
          />
          <Field label="Dirección" value={data?.direccion ?? ""} capitalize />
          <Field label="Municipio" value={data?.municipio ?? ""} capitalize />
          <Field
            label="Departamento"
            value={data?.departamento ?? ""}
            capitalize
          />
          <Field
            label="Correo institucional"
            value={data?.correo_institucional ?? ""}
          />
          <Field
            label="Telefono institucional"
            value={data?.telefono_institucional ?? ""}
          />
        </div>
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar Contacto</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="correo_personal"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Correo personal</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telefono_personal"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono personal</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="correo_institucional"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Correo institucional</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telefono_institucional"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono institucional</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="direccion"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Dirección</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="municipio"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Municipio</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="departamento"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Departamento</FormLabel>

                      <Select
                        onValueChange={(value) =>
                          field.onChange(value === "__none__" ? "" : value)
                        }
                        value={field.value || "__none__"}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccione departamento" />
                          </SelectTrigger>
                        </FormControl>

                        <SelectContent>
                          <SelectItem value="__none__">
                            Sin especificar
                          </SelectItem>
                          <SelectItem value="Alta Verapaz">
                            Alta Verapaz
                          </SelectItem>
                          <SelectItem value="Baja Verapaz">
                            Baja Verapaz
                          </SelectItem>
                          <SelectItem value="Chimaltenango">
                            Chimaltenango
                          </SelectItem>
                          <SelectItem value="Chiquimula">Chiquimula</SelectItem>
                          <SelectItem value="El Progreso">
                            El Progreso
                          </SelectItem>
                          <SelectItem value="Escuintla">Escuintla</SelectItem>
                          <SelectItem value="Guatemala">Guatemala</SelectItem>
                          <SelectItem value="Huehuetenango">
                            Huehuetenango
                          </SelectItem>
                          <SelectItem value="Izabal">Izabal</SelectItem>
                          <SelectItem value="Jalapa">Jalapa</SelectItem>
                          <SelectItem value="Jutiapa">Jutiapa</SelectItem>
                          <SelectItem value="Petén">Petén</SelectItem>
                          <SelectItem value="Quetzaltenango">
                            Quetzaltenango
                          </SelectItem>
                          <SelectItem value="Quiché">Quiché</SelectItem>
                          <SelectItem value="Retalhuleu">Retalhuleu</SelectItem>
                          <SelectItem value="Sacatepéquez">
                            Sacatepéquez
                          </SelectItem>
                          <SelectItem value="San Marcos">San Marcos</SelectItem>
                          <SelectItem value="Santa Rosa">Santa Rosa</SelectItem>
                          <SelectItem value="Sololá">Sololá</SelectItem>
                          <SelectItem value="Suchitepéquez">
                            Suchitepéquez
                          </SelectItem>
                          <SelectItem value="Totonicapán">
                            Totonicapán
                          </SelectItem>
                          <SelectItem value="Zacapa">Zacapa</SelectItem>
                        </SelectContent>
                      </Select>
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
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Guardando..." : "Guardar"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}

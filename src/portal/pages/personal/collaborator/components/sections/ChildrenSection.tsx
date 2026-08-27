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
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";
import SectionCard from "../SectionCard";
import { toast } from "sonner";
import type { HijosColaborador } from "@/interfaces/personal/collaborator.interface";
import { getAge, handleDate } from "@/lib/handleDate";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateChildrenMutation } from "@/queries/personal/useCollaboratorQuery";

const schema = z.object({
  nombres: z.string()
            .trim()
            .min(1, "Requerido"),
  apellidos: z.string()
  .trim()
  .min(1, "Requerido"),
  fecha_nacimiento: z.string().min(1, "Requerido"),
  es_femenino: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  data: HijosColaborador[];
  colaborador_id: string;
  canEdit?: boolean;
}

export default function ChildrenSection({
  data = [],
  colaborador_id,
  canEdit,
}: Props) {
  const [open, setOpen] = useState(false);

  const createChild = useCreateChildrenMutation(colaborador_id)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nombres: "",
      apellidos: "",
      fecha_nacimiento: "",
      es_femenino: true,
    },
  });
  const handleAdd = (values: FormValues) => {
    createChild.mutate(values);
    form.reset();
    setOpen(false);
    toast("Familiar agregado.");
  };

  // const handleDelete = (id: string) => {
  //   toast("Familiar eliminado.");
  // };

  return (
    <>
      <SectionCard
        title="Información Hijos"
        onAdd={() => {
          form.reset();
          setOpen(true);
        }}
        addLabel="Agregar Hijo/a"
        canEdit={canEdit}
      >
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin información de hijos.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {data.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-3 p-3 rounded-lg border"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100">
                  <Users className="h-4 w-4 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {m.nombres} {m.apellidos}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {m.es_femenino ? "Hija" : "Hijo"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Fecha de nacimiento: {handleDate(m.fecha_nacimiento)} -{" "}
                    {getAge(m.fecha_nacimiento)} años
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {getAge(m.fecha_nacimiento) < 18 && (
                    <Badge variant="secondary" className="text-xs bg-green-200">
                      Menor de edad
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Agregar informacion de dependiente</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleAdd)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="nombres"
                render={({ field }) => (
                  <FormItem>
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
                  <FormItem>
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
                      <Input type="date" {...field} />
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
                    <FormLabel>Sexo</FormLabel>

                    <Select
                      onValueChange={(value) =>
                        field.onChange(value === "true")
                      }
                      value={field.value ? "true" : "false"}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione" />
                        </SelectTrigger>
                      </FormControl>

                      <SelectContent>
                        <SelectItem value="true">Femenino</SelectItem>
                        <SelectItem value="false">Masculino</SelectItem>
                      </SelectContent>
                    </Select>

                    <FormMessage />
                  </FormItem>
                )}
              />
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

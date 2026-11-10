import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Select,
} from "@/components/ui/select";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";
import { toInputDate } from "@/lib/handleDate";
import { useActiveFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobPositionEmployeeMutation, useJobPositionQuery, useRenglonQuery } from "@/queries/personal/useJobPositionQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

const schema = z.object({
  instalacion_id: z.string().min(1, "Es necesario seleccionar la instalacion"),
  fecha_inicio: z.string().min(1, "La fecha es requerida"),
  plaza_id: z.string().min(1, "La plaza es requerida"),
  renglon_id: z.string().min(1, "El renglon es requerido")
});

type FormValues = z.infer<typeof schema>;

interface Props {
  collaborator: Collaborator;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const AsignCollaborator = ({ collaborator, open, setOpen }: Props) => {
  const [instalacion, setInstalacion] = useState("");
  const [plaza, setPlaza] = useState("");
  const [renglon, setRenglon] = useState("");

  const { data: facilities = [] } = useActiveFacilitiesQuery();

  const { data: plazas = [] } = useJobPositionQuery(instalacion);

    const { data: renglones = [] } = useRenglonQuery();
  
    const addJobPositionMutation = useJobPositionEmployeeMutation();
  

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      instalacion_id: "",
      fecha_inicio: "",
      plaza_id: "",
      renglon_id: ""
    },
  });

  const handleCancel = () => {
    form.reset();
    setOpen(false);
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      form.reset();
    }

    setOpen(isOpen);
  };

  const handleAssignCollaborator = (values: FormValues) => {
    const payload: Omit<ColaboradorPlaza, "id"> = {
      plaza_id: plaza,
      colaborador_id: collaborator.id,
      fecha_inicio: values.fecha_inicio,
      renglon_id: renglon,
    };

    addJobPositionMutation.mutate(payload);
  
    toast("Datos listos para guardar.");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            Asignar plaza a {collaborator.nombres} {collaborator.apellidos}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleAssignCollaborator)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4">
              <FormField
                control={form.control}
                name="instalacion_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instalacion deportiva</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setInstalacion(value);
                        form.setValue("plaza_id", ""); // limpia la plaza al cambiar instalación
                      }}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="w-full">
                        {facilities.map((i) => (
                          <SelectItem key={i.id} value={i.id}>
                            {i.nombre_instalacion}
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
                name="fecha_inicio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de inicio</FormLabel>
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
                name="plaza_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plazas disponibles</FormLabel>
                    <Select 
                    onValueChange={(value) => {
                      field.onChange(value);
                      setPlaza(value);
                    }}
                    value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                      </FormControl>

                      <SelectContent>
                        {plazas
                          .filter((p) => p.nombres === null)
                          .map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.puesto}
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
                name="renglon_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Renglon</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setRenglon(value);
                      }}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="w-full">
                        {renglones.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.renglon}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancelar
              </Button>
              <Button type="submit">Asignar</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AsignCollaborator;

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { Facility } from "@/interfaces/facilities.response";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toInputDate } from "@/lib/handleDate";
import { useForm } from "react-hook-form";
import z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useAddNewInformFacilityMutation } from "@/queries/travels/useTravelsQuery";

const schema = z.object({
  informe_id: z.string(),
  fecha_inicio: z.string(),
  fecha_fin: z.string(),
  instalacion_id: z.string(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  travelInformId: string;
  facilities: Facility[];
  selectedFacilities: string[];
  setSelectedFacilities: React.Dispatch<React.SetStateAction<string[]>>;
  fecha_inicio?: string;
  fecha_fin?: string;
  open: boolean;
  setOpen: (open: boolean) => void;
}

export default function FacilitySelectorDialog({
  travelInformId,
  facilities,
  selectedFacilities,
  setSelectedFacilities,
  open,
  setOpen,
  fecha_inicio,
  fecha_fin,
}: Props) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      informe_id: travelInformId,
      instalacion_id: "",
      fecha_inicio: "",
      fecha_fin: "",
    },
  });
  const fechaInicio = form.watch("fecha_inicio");
const {mutate} = useAddNewInformFacilityMutation();
  const minDate = toInputDate(fecha_inicio);
  const maxDate = toInputDate(fecha_fin);
  useEffect(() => {
    if (!fechaInicio) return;

    const fechaFin = form.getValues("fecha_fin");

    if (fechaFin < fechaInicio || fechaFin > maxDate) {
      form.setValue("fecha_fin", fechaInicio);
    }
  }, [fechaInicio, maxDate, form]);
  useEffect(() => {
    if (open && fecha_inicio) {
      const inicio = toInputDate(fecha_inicio);

      form.reset({
        informe_id: travelInformId,
        instalacion_id: "",
        fecha_inicio: inicio,
        fecha_fin: inicio,
      });
    }
  }, [open, fecha_inicio, travelInformId, form]);

  const handleFechaInicioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuevaFecha = e.target.value;

    form.setValue("fecha_inicio", nuevaFecha);

    const fechaFin = form.getValues("fecha_fin");

    if (fechaFin < nuevaFecha || fechaFin > maxDate) {
      form.setValue("fecha_fin", nuevaFecha);
    }
  };

  const handleFechaFinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    form.setValue("fecha_fin", e.target.value);
  };

  //TODO: agregar logica de posteo de informacion
  const handleSave = (data: FormValues) => {
    if (selectedFacilities.includes(data.instalacion_id)) {
      alert("La instalación fue seleccionada anteriormente");
      return;
    }

    if (data.fecha_inicio < minDate || data.fecha_inicio > maxDate) {
      alert("La fecha de inicio está fuera del rango permitido");
      return;
    }

    if (data.fecha_fin < data.fecha_inicio) {
      alert("La fecha de fin no puede ser anterior");
      return;
    }

    if (data.fecha_fin > maxDate) {
      alert("La fecha de fin no puede ser posterior");
      return;
    }

    setSelectedFacilities((prev) => [...prev, data.instalacion_id]);
    mutate(data);

    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nueva visita</DialogTitle>
          <DialogDescription>
            Formulario para agregar una instalacion deportiva al informe de
            visita
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSave)} className="space-y-4">
            <FormField
              control={form.control}
              name="instalacion_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Departamento</FormLabel>

                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccione una instalación" />
                      </SelectTrigger>
                    </FormControl>

                    <SelectContent>
                      {facilities.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.nombre_instalacion}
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
                    <Input
                      type="date"
                      min={minDate}
                      max={maxDate}
                      value={field.value}
                      onChange={(e) => {
                        handleFechaInicioChange(e);
                        field.onChange(e);
                      }}
                    />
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
                    <Input
                      type="date"
                      min={minDate}
                      max={maxDate}
                      value={field.value}
                      onChange={(e) => {
                        handleFechaFinChange(e);
                        field.onChange(e);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button className="w-full" type="submit">
              Crear informe
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

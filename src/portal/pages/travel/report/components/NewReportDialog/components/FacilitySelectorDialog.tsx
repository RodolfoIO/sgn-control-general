import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

interface Props {
  travelInformId: string;
  facilities: Facility[];
  selectedFacilities: string[];
  setSelectedFacilities: React.Dispatch<React.SetStateAction<string[]>>;
  fecha_inicio?: Date;
  fecha_fin?: Date;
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
  const [instalacion, setInstalacion] = useState("");

  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const minDate = toInputDate(fecha_inicio);
  const maxDate = toInputDate(fecha_fin);

  useEffect(() => {
    if (open && fecha_inicio) {
      const inicio = toInputDate(fecha_inicio);

      setFechaInicio(inicio);
      setFechaFin(inicio);
    }
  }, [open, fecha_inicio]);

  const handleFechaInicioChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const nuevaFecha = e.target.value;

    setFechaInicio(nuevaFecha);

    // Siempre inicia con la misma fecha
    if (fechaFin < nuevaFecha || fechaFin > maxDate) {
      setFechaFin(nuevaFecha);
    }
  };

  const handleFechaFinChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setFechaFin(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!instalacion) {
      alert("Seleccione una instalación");
      return;
    }

    if (selectedFacilities.includes(instalacion)) {
      alert("La instalacion fue seleccionada anteriormente")
      return;
    }

    if (fechaInicio < minDate || fechaInicio > maxDate) {
      alert("La fecha de inicio está fuera del rango permitido");
      return;
    }

    if (fechaFin < fechaInicio) {
      alert("La fecha de fin no puede ser anterior a la fecha de inicio");
      return;
    }

    if (fechaFin > maxDate) {
      alert("La fecha de fin no puede ser posterior a la fecha máxima");
      return;
    }

    console.log({
      travelInformId,
      instalacion,
      fechaInicio,
      fechaFin,
    });

    setSelectedFacilities((prev) => [...prev, instalacion]);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nueva visita</DialogTitle>
          <DialogDescription>Formulario para agregar una instalacion deportiva al informe de visita</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Instalación deportiva</Label>

            <Select value={instalacion} onValueChange={setInstalacion}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Seleccione una instalación" />
              </SelectTrigger>

              <SelectContent>
                {facilities.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.nombre_instalacion}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Fecha de inicio</Label>

            <Input
              type="date"
              value={fechaInicio}
              onChange={handleFechaInicioChange}
              min={minDate}
              max={maxDate}
            />
          </div>

          <div>
            <Label>Fecha de fin</Label>

            <Input
              type="date"
              value={fechaFin}
              onChange={handleFechaFinChange}
              min={fechaInicio}
              max={maxDate}
            />
          </div>

          <Button className="w-full" type="submit">
            Crear informe
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
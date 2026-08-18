import {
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
import type { Viatico } from "@/interfaces/viatico.interface";
import { handleDate } from "@/lib/handleDate";
import type { Control } from "react-hook-form";
import type { NewReportForm } from "../schema";

interface Props {
  control: Control<NewReportForm>;
  viaticos: Viatico[];
}

const getViaticoLabel = (viatico: Viatico) => {
  const fechaInicio = handleDate(viatico.fechaInicio);
  const fechaFin = handleDate(viatico.fechaFin);
  const fecha =
    fechaInicio === "Sin información"
      ? "Fecha pendiente"
      : fechaInicio === fechaFin
        ? fechaInicio
        : `${fechaInicio} - ${fechaFin}`;

  return `${viatico.correlativo} — ${fecha}`;
};

export default function ViaticoSelector({ control, viaticos }: Props) {
  return (
    <FormField
      control={control}
      name="viatico_id"
      render={({ field }) => (
        <FormItem className="w-full mb-4">
          <FormLabel>Viático</FormLabel>

          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Seleccione un viático" />
              </SelectTrigger>
            </FormControl>

            <SelectContent>
              {viaticos.map((v) => (
                <SelectItem key={v.correlativo} value={v.correlativo}>
                  {getViaticoLabel(v)}
                </SelectItem>
              ))}
              <SelectItem key={"sin viatico"} value={"sin viatico"}>
                  Visita sin viatico
                </SelectItem>
            </SelectContent>
          </Select>

          <FormMessage />
        </FormItem>
      )}
    />
  );
}

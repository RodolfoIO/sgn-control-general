import { useForm, useWatch } from "react-hook-form";
import { newReportSchema, type NewReportForm } from "./schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useNewReport } from "./hooks/useNewReport";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import YearSelector from "@/components/YearSelector";
import ViaticoSelector from "./components/ViaticoSelector";
import ViaticoCard from "./components/ViaticoCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/store/auth.store";
import { useAddNewInformMutation } from "@/queries/travels/useTravelsQuery";
import { useNavigate } from "react-router";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toInputDate } from "@/lib/handleDate";
import type { TravelInform } from "@/interfaces/travels/travelInforms.interface";
import { toast } from "sonner";

interface Props {
  open: boolean;
  setOpen: (open: boolean) => void;
  notToShowViaticos?: string[];
}

const NewTravelInformDialog = ({ open, setOpen, notToShowViaticos }: Props) => {
  // 1. State
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // 2. Navegación
  const navigate = useNavigate();

  // 3. Stores
  const { user } = useAuthStore();

  // 4. Queries
  const { filteredViaticos, years, departments } = useNewReport(selectedYear);
  // 5. Mutations
  const { mutateAsync, isPending } = useAddNewInformMutation();

  // 6. Form
  const form = useForm<NewReportForm>({
    resolver: zodResolver(newReportSchema),
    defaultValues: {
      anio: selectedYear.toString(),
      viatico_id: "",
      colaborador_id: user?.colaborador_id,
      fecha_inicio: undefined,
      fecha_fin: undefined,
      destino: [],
      justificacion: "",
    },
  });

  // 7. Watches
  const viaticoId = useWatch({
    control: form.control,
    name: "viatico_id",
  });

  const fechaInicio = useWatch({
    control: form.control,
    name: "fecha_inicio",
  });

  // 8. Valores derivados (useMemo)
  const isWithoutViatico = viaticoId === "sin viatico";

  const viaticosToShow = filteredViaticos.filter(
    (v) => !(notToShowViaticos ?? []).includes(v.correlativo)
  );

  const selectedViatico = useMemo(() => {
    if (isWithoutViatico) return null;

    return filteredViaticos.find((v) => v.correlativo === viaticoId) ?? null;
  }, [filteredViaticos, viaticoId, isWithoutViatico]);

  const minDate = selectedViatico
  ? toInputDate(selectedViatico.fechaInicio)
  : "";

const maxDate = selectedViatico
  ? toInputDate(selectedViatico.fechaFin)
  : "";

  useEffect(() => {
    form.setValue("anio", selectedYear.toString());
  }, [selectedYear, form]);

  useEffect(() => {
    if (!viaticoId) return;

    if (isWithoutViatico) {
      form.setValue("fecha_inicio", undefined);
      form.setValue("fecha_fin", undefined);
      form.setValue("destino", []);
      form.setValue("justificacion", "");
    
      form.clearErrors([
        "fecha_inicio",
        "fecha_fin",
        "destino",
      ]);
    
      return;
    }

    if (!selectedViatico) return;

    form.setValue(
      "fecha_inicio",
      toInputDate(selectedViatico.fechaInicio)
    );
    
    form.setValue(
      "fecha_fin",
      toInputDate(selectedViatico.fechaFin)
    );

    form.setValue(
      "destino",
      selectedViatico.destino,
    );

    form.setValue(
      "justificacion",
      selectedViatico.justificacion
    )
  }, [viaticoId, selectedViatico, isWithoutViatico, form]);

  // 10. Handlers
  const onSubmit = async (formData: NewReportForm) => {
    const data: Partial<TravelInform> = {
      ...formData,
      fecha_inicio: toInputDate(formData.fecha_inicio) ?? "",
      fecha_fin: formData.fecha_fin ?? "",
    };
  
    try {
      const inform = await mutateAsync(data);
      setOpen(false);
      navigate(`/home/visitas/informe/${inform.id}`);
    } catch (error) {
      console.error("Error al crear el informe:", error);
      toast.error("No fue posible crear el informe de visita");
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
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nuevo informe de visita</DialogTitle>
          <DialogDescription>
            Seleccione el viático o registre una visita sin viático.
          </DialogDescription>
        </DialogHeader>

        <YearSelector
          years={years}
          selectedYear={selectedYear}
          setYear={setSelectedYear}
        />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ViaticoSelector
              control={form.control}
              viaticos={viaticosToShow}
            />

            {selectedViatico && <ViaticoCard viatico={selectedViatico} />}

            {viaticoId === "sin viatico" && (
              <>
                <FormField
                  control={form.control}
                  name="fecha_inicio"
                  render={({ field }) => (
                    <FormItem className="mb-4">
                      <FormLabel>Fecha inicio</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={field.value ?? ""}
                          min={minDate}
                          max={maxDate}
                          onChange={(e) => field.onChange(e.target.value)}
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
                      <FormLabel>Fecha fin</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={field.value ?? ""}
                          min={fechaInicio || minDate}
                          max={maxDate}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="destino"
                  render={({ field }) => (
                    <FormItem className="mb-4">
                      <FormLabel>Departamentos visitados</FormLabel>
                      <div className="grid grid-cols-2 gap-3 rounded-md border p-4 sm:grid-cols-3">
                        {departments.map((department) => {
                          const selected = field.value.includes(department);

                          return (
                            <label
                              key={department}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <Checkbox
                                checked={selected}
                                onCheckedChange={(checked) =>
                                  field.onChange(
                                    checked
                                      ? [...field.value, department]
                                      : field.value.filter((item) => item !== department),
                                  )
                                }
                              />
                              {department}
                            </label>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="justificacion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Justificación de la visita</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describa el motivo de la visita"
                          className="min-h-24"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            <Button className="w-full mt-4" type="submit" disabled={isPending}>
              {isPending ? "Creando informe..." : "Crear informe"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default NewTravelInformDialog;

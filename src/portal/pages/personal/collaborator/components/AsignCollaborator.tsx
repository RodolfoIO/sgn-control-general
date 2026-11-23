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
import {
  useAvailableJobPositionsQuery,
  useJobPositionEmployeeMutation,
  useRenglonQuery,
} from "@/queries/personal/useJobPositionQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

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
  const user = useAuthStore((state) => state.user);

  const { data: activeFacilities = [] } = useActiveFacilitiesQuery();
  const facilities = useMemo(
    () => getFacilitiesAvailableToUser(activeFacilities, user),
    [activeFacilities, user],
  );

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
  const fechaInicio = form.watch("fecha_inicio");
  const plazaSeleccionada = form.watch("plaza_id");
  const { data: plazas = [] } = useAvailableJobPositionsQuery(
    instalacion,
    fechaInicio,
  );

  useEffect(() => {
    if (!fechaInicio) return;
    const selectedPlaza = plazas.find(
      (item) => item.id === plazaSeleccionada,
    );
    if (selectedPlaza && !selectedPlaza.disponible) {
      form.setValue("plaza_id", "");
    }
  }, [fechaInicio, form, plazaSeleccionada, plazas]);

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

  const handleAssignCollaborator = async (values: FormValues) => {
    const payload: Omit<ColaboradorPlaza, "id"> = {
      plaza_id: values.plaza_id,
      colaborador_id: collaborator.id,
      fecha_inicio: values.fecha_inicio,
      renglon_id: values.renglon_id,
    };

    try {
      await addJobPositionMutation.mutateAsync(payload);
      form.reset();
      setInstalacion("");
      setOpen(false);
      toast.success(
        collaborator.colaborador_plaza_id
          ? "El cambio de plaza fue registrado."
          : "La plaza fue asignada correctamente.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error, "No fue posible registrar la plaza."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {collaborator.colaborador_plaza_id ? "Cambiar" : "Asignar"} plaza a{" "}
            {collaborator.nombres} {collaborator.apellidos}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleAssignCollaborator)}
            className="space-y-4"
          >
            {collaborator.colaborador_plaza_id && (
              <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                Plaza actual:{" "}
                <span className="font-medium">{collaborator.puesto}</span> en{" "}
                <span className="font-medium">{collaborator.instalacion}</span>.
                El tramo actual se cerrará el día anterior a la nueva fecha.
              </div>
            )}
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
                          .filter((p) => p.disponible)
                          .map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.puesto}
                              {p.proxima_fecha_inicio
                                ? ` · próxima ocupación ${p.proxima_fecha_inicio}`
                                : ""}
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
              <Button
                type="submit"
                disabled={addJobPositionMutation.isPending}
              >
                {addJobPositionMutation.isPending
                  ? "Guardando..."
                  : collaborator.colaborador_plaza_id
                    ? "Cambiar plaza"
                    : "Asignar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AsignCollaborator;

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
import { useUpdateCollaboratorJobPositionMutation } from "@/queries/personal/useCollaboratorQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

const schema = z.object({
  fecha_fin: z.string().min(1, "La fecha es requerida"),
  motivo_retiro: z.string().min(1, "El motivo es requerido"),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  collaborator: Collaborator;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DeactivateCollaborator = ({ collaborator, open, setOpen }: Props) => {
  const deactivateCollaboratorMutation =
    useUpdateCollaboratorJobPositionMutation(collaborator.colaborador_plaza_id);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fecha_fin: "",
      motivo_retiro: "",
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

  const handleDeactivateCollaborator = (values: Partial<ColaboradorPlaza>) => {
    deactivateCollaboratorMutation.mutate(values);
    setOpen(false);
    toast("Colaborador dado de baja correctamente.");
  };
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            Dar de baja a {collaborator.nombres} {collaborator.apellidos}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleDeactivateCollaborator)}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fecha_fin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de baja</FormLabel>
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
                name="motivo_retiro"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Motivo de baja</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="renuncia">Renuncia</SelectItem>
                        <SelectItem value="despido">Despido</SelectItem>
                        <SelectItem value="fallecimiento">
                          Fallecimiento
                        </SelectItem>
                        <SelectItem value="cambio_puesto">
                          Cambio de puesto
                        </SelectItem>
                        <SelectItem value="retiro_voluntario">
                          Retiro voluntario
                        </SelectItem>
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
                onClick={handleCancel}
              >
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default DeactivateCollaborator;

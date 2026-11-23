import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";
import { useUpdateCollaboratorJobPositionMutation } from "@/queries/personal/useCollaboratorQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";
import { getErrorMessage } from "@/lib/getErrorMessage";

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

export default function FinalizeCollaboratorPosition({
  collaborator,
  open,
  setOpen,
}: Props) {
  const mutation = useUpdateCollaboratorJobPositionMutation(
    collaborator.colaborador_plaza_id,
  );
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fecha_fin: "",
      motivo_retiro: "",
    },
  });

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) form.reset();
    setOpen(isOpen);
  };

  const handleSubmit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync(
        values as Partial<ColaboradorPlaza>,
      );
      form.reset();
      setOpen(false);
      toast.success("La plaza actual fue finalizada.");
    } catch (error) {
      toast.error(getErrorMessage(error, "No fue posible finalizar la plaza."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Finalizar plaza actual</DialogTitle>
          <DialogDescription>
            {collaborator.nombres} {collaborator.apellidos} seguirá activo y
            quedará sin plaza desde el día siguiente a la fecha indicada.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="fecha_fin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Último día en la plaza</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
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
                  <FormLabel>Motivo</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccionar" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="finalizacion_temporal">
                        Finalización temporal
                      </SelectItem>
                      <SelectItem value="cambio_puesto">
                        Cambio de puesto
                      </SelectItem>
                      <SelectItem value="reasignacion">
                        Reasignación
                      </SelectItem>
                      <SelectItem value="otro">Otro</SelectItem>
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
                onClick={() => handleOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Guardando..." : "Finalizar plaza"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

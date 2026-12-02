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
import { Textarea } from "@/components/ui/textarea";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { useReactivateCollaboratorMutation } from "@/queries/personal/useCollaboratorQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

const schema = z.object({
  motivo: z.string().trim().min(1, "El motivo es requerido"),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  collaborator: Collaborator;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const ReactivateCollaborator = ({ collaborator, open, setOpen }: Props) => {
  const reactivateCollaboratorMutation = useReactivateCollaboratorMutation(
    collaborator.id,
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      motivo: "",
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

  const handleReactivateCollaborator = async (values: FormValues) => {
    try {
      await reactivateCollaboratorMutation.mutateAsync(values.motivo);
      form.reset();
      setOpen(false);
      toast.success("Colaborador reactivado correctamente.");
    } catch (error) {
      toast.error(
        getErrorMessage(error, "No fue posible reactivar al colaborador."),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Reactivar a {collaborator.nombres} {collaborator.apellidos}
          </DialogTitle>
          <DialogDescription>
            El colaborador volverá a estar activo y podrá recibir una nueva
            asignación de plaza. La asignación que se cerró con la baja no se
            restaura automáticamente.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleReactivateCollaborator)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="motivo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo de reactivación</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Indique por qué se reactiva al colaborador"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={reactivateCollaboratorMutation.isPending}
              >
                {reactivateCollaboratorMutation.isPending
                  ? "Guardando..."
                  : "Reactivar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default ReactivateCollaborator;

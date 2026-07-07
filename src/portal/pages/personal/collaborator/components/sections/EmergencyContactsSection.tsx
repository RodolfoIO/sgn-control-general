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
import { Phone, User, Trash2, Pencil } from "lucide-react";
import SectionCard from "../SectionCard";
import { toast } from "sonner";
import type { ContactoEmergencia } from "@/interfaces/personal/collaborator.interface";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateEmergencyContactMutation,
  useDeleteEmergencyContactMutation,
  useUpdateEmergencyContactMutation,
} from "@/queries/personal/useCollaboratorQuery";

const schema = z.object({
  id: z.string(),
  nombres: z.string().min(1, "El nombre es requerido"),
  apellidos: z.string().min(1, "El apellido es requerido"),
  telefono: z.string().min(1, "El telefono es requerido"),
  correo: z.string().optional(),
  direccion: z.string().optional(),
  municipio: z.string().optional(),
  departamento: z.string().optional(),
  parentesco: z.string().min(1, "El parentesco es requerido"),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  data: ContactoEmergencia[];
  canEdit?: boolean;
  canDelete?: boolean;
  colaborador_id: string;
}

export default function EmergencyContactsSection({
  data,
  canEdit,
  canDelete,
  colaborador_id,
}: Props) {
  const [open, setOpen] = useState(false);
  const [editingContact, setEditingContact] =
    useState<ContactoEmergencia | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactoEmergencia | null>(
    null,
  );
  const updateEmergencyContact = useUpdateEmergencyContactMutation();
  const createEmergencyContact =
    useCreateEmergencyContactMutation(colaborador_id);
  const deleteEmergencyContact = useDeleteEmergencyContactMutation();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: "",
      nombres: "",
      apellidos: "",
      telefono: "",
      correo: "",
      direccion: "",
      municipio: "",
      departamento: "",
      parentesco: "",
    },
  });

  const handleSave = (values: FormValues) => {
    if (editingContact) {
      // Editar
      updateEmergencyContact.mutate(values);

      toast("Contacto actualizado.");
    } else {
      // Crear
      createEmergencyContact.mutateAsync(values);

      toast("Contacto agregado.");
    }

    form.reset();
    setEditingContact(null);
    setOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    deleteEmergencyContact.mutate(deleteTarget.id);
    toast("Contacto eliminado.");

    setDeleteTarget(null);
  };

  const handleEdit = (contact: ContactoEmergencia) => {
    setEditingContact(contact);

    form.reset({
      id: contact.id,
      nombres: contact.nombres,
      apellidos: contact.apellidos,
      telefono: contact.telefono,
      correo: contact.correo,
      direccion: contact.direccion,
      municipio: contact.municipio,
      departamento: contact.departamento,
      parentesco: contact.parentesco,
    });

    setOpen(true);
  };

  return (
    <>
      <SectionCard
        title="Contactos de Emergencia"
        onAdd={() => {
          setEditingContact(null);
          form.reset({
            id: "",
            nombres: "",
            apellidos: "",
            telefono: "",
            correo: "",
            direccion: "",
            municipio: "",
            departamento: "",
            parentesco: "",
          });
          setOpen(true);
        }}
        addLabel="Agregar Contacto"
        canEdit={canEdit}
      >
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin contactos de emergencia.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {data.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 p-3 rounded-lg border"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100">
                  <User className="h-4 w-4 text-red-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {c.nombres} {c.apellidos}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.parentesco}
                  </p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                    <Phone className="h-3 w-3" />
                    {c.telefono}
                  </div>
                </div>
                {(canEdit ||
                  canDelete) && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7"
                      onClick={() => handleEdit(c)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7"
                    onClick={() => setDeleteTarget(c)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Agregar Contacto de Emergencia</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSave)}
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
                name="telefono"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Teléfono</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="correo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Correo electronico</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="direccion"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Direccion</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="municipio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Municipio</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="departamento"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Departamento</FormLabel>

                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value?.toString()}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione departamento" />
                        </SelectTrigger>
                      </FormControl>

                      <SelectContent>
                        <SelectItem value="Alta Verapaz">
                          Alta Verapaz
                        </SelectItem>
                        <SelectItem value="Baja Verapaz">
                          Baja Verapaz
                        </SelectItem>
                        <SelectItem value="Chimaltenango">
                          Chimaltenango
                        </SelectItem>
                        <SelectItem value="Chiquimula">Chiquimula</SelectItem>
                        <SelectItem value="El Progreso">El Progreso</SelectItem>
                        <SelectItem value="Escuintla">Escuintla</SelectItem>
                        <SelectItem value="Guatemala">Guatemala</SelectItem>
                        <SelectItem value="Huehuetenango">
                          Huehuetenango
                        </SelectItem>
                        <SelectItem value="Izabal">Izabal</SelectItem>
                        <SelectItem value="Jalapa">Jalapa</SelectItem>
                        <SelectItem value="Jutiapa">Jutiapa</SelectItem>
                        <SelectItem value="Petén">Petén</SelectItem>
                        <SelectItem value="Quetzaltenango">
                          Quetzaltenango
                        </SelectItem>
                        <SelectItem value="Quiché">Quiché</SelectItem>
                        <SelectItem value="Retalhuleu">Retalhuleu</SelectItem>
                        <SelectItem value="Sacatepéquez">
                          Sacatepéquez
                        </SelectItem>
                        <SelectItem value="San Marcos">San Marcos</SelectItem>
                        <SelectItem value="Santa Rosa">Santa Rosa</SelectItem>
                        <SelectItem value="Sololá">Sololá</SelectItem>
                        <SelectItem value="Suchitepéquez">
                          Suchitepéquez
                        </SelectItem>
                        <SelectItem value="Totonicapán">Totonicapán</SelectItem>
                        <SelectItem value="Zacapa">Zacapa</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="parentesco"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parentesco</FormLabel>

                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value?.toString()}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione parentesco" />
                        </SelectTrigger>
                      </FormControl>

                      <SelectContent>
                        <SelectItem value="Padre">Padre</SelectItem>
                        <SelectItem value="Madre">Madre</SelectItem>
                        <SelectItem value="Abuelo">Abuelo</SelectItem>
                        <SelectItem value="Abuela">Abuela</SelectItem>
                        <SelectItem value="Hijo">Hijo</SelectItem>
                        <SelectItem value="Hija">Hija</SelectItem>
                        <SelectItem value="Tio">Tio</SelectItem>
                        <SelectItem value="Tia">Tia</SelectItem>
                        <SelectItem value="Hermano">Hermano</SelectItem>
                        <SelectItem value="Hermana">Hermana</SelectItem>
                        <SelectItem value="Primo">Primo</SelectItem>
                        <SelectItem value="Prima">Prima</SelectItem>
                        <SelectItem value="Conyuge">Conyuge</SelectItem>
                        <SelectItem value="Esposo">Esposo</SelectItem>
                        <SelectItem value="Esposa">Esposa</SelectItem>
                        <SelectItem value="Amigo">Amigo</SelectItem>
                        <SelectItem value="Amiga">Amiga</SelectItem>
                        <SelectItem value="Sobrino">Sobrino</SelectItem>
                        <SelectItem value="Sobrina">Sobrina</SelectItem>
                      </SelectContent>
                    </Select>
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
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirmar eliminación</DialogTitle>
          </DialogHeader>

          <p className="text-sm text-muted-foreground">
            ¿Seguro que deseas eliminar el contacto de emergencia{" "}
            <span className="font-semibold">
              {deleteTarget?.nombres} {deleteTarget?.apellidos}
            </span>
            ?
          </p>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>

            <Button variant="destructive" onClick={confirmDelete}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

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
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Pencil, Trash2 } from "lucide-react";
import SectionCard from "../SectionCard";
import { toast } from "sonner";
import type { Education } from "@/interfaces/personal/collaborator.interface";
import { handleDate } from "@/lib/handleDate";
import {
  useCreateEducationMutation,
  useDeleteEducationMutation,
  useUpdateEducationMutation,
} from "@/queries/personal/useCollaboratorQuery";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const schema = z.object({
  id: z.string().optional(),
  establecimiento: z.string().optional(),
  nivel_academico: z.string().min(1, "Requerido"),
  titulo: z.string().optional(),
  fecha_inicio: z.string().optional(),
  fecha_fin: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  data: Education[];
  canEdit?: boolean;
  canDelete?: boolean;
  colaborador_id: string;
}

export default function EducationSection({ data, canEdit, canDelete, colaborador_id }: Props) {
  const [open, setOpen] = useState(false);
  const [editingEducation, setEditingEducation] = useState<Education | null>(
    null,
  );

  const [deleteTarget, setDeleteTarget] = useState<Education | null>(null);
  const updateEducation = useUpdateEducationMutation();
  const createEducation = useCreateEducationMutation(colaborador_id);
  const deleteEducation = useDeleteEducationMutation();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: "",
      nivel_academico: "",
      titulo: "",
      establecimiento: "",
      fecha_inicio: "",
      fecha_fin: "",
    },
  });
  const handleSave = (values: FormValues) => {
    if (editingEducation) {
      // Editar
      updateEducation.mutate(values);

      toast("Informacion de estudio actualizada.");
    } else {
      form.reset();
      setOpen(false);
      // Crear
      createEducation.mutateAsync(values);

      toast("Informacion de estudio agregada.");
    }

    form.reset();
    setEditingEducation(null);
    setOpen(false);
  };
  const confirmDelete = () => {
    if (!deleteTarget) return;
  
    deleteEducation.mutate(deleteTarget.id);
    toast("Contacto eliminado.");
  
    setDeleteTarget(null);
  };
  const handleEdit = (education: Education) => {
    setEditingEducation(education);

    form.reset({
      id: education.id,
      establecimiento: education.establecimiento,
      nivel_academico: education.nivel_academico,
      titulo: education.titulo,
      fecha_inicio: education.fecha_inicio,
      fecha_fin: education.fecha_fin,
    });

    setOpen(true);
  };

  return (
    <>
      <SectionCard
        title="Estudios"
        onAdd={() => {
          setEditingEducation(null);
          form.reset({
            id: "",
            nivel_academico: "",
            titulo: "",
            establecimiento: "",
            fecha_inicio: "",
            fecha_fin: "",
          });
          setOpen(true);
        }}
        addLabel="Agregar Estudio"
        canEdit={canEdit}
      >
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin registros de estudios.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {data.map((edu) => (
              <div
                key={edu.id}
                className="flex items-start gap-3 p-3 rounded-lg border"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <GraduationCap className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm capitalize">
                    {edu.establecimiento}
                  </p>
                  <p className="text-sm text-muted-foreground capitalize">
                    {edu.nivel_academico} · {edu.titulo}
                  </p>
                  <Badge variant="outline" className="w-fit text-xs mt-1">
                    {handleDate(edu.fecha_inicio)} – {handleDate(edu.fecha_fin)}
                  </Badge>
                </div>
                {(canEdit ||
                  canDelete) && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7"
                  onClick={() => handleEdit(edu)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>)}
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTarget(edu)}
                  >
                  <Trash2 className="h-4 w-4" />
                </Button>)}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Agregar Estudio</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSave)}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="establecimiento"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Establecimiento</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                control={form.control}
                name="nivel_academico"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nivel academico</FormLabel>

                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value?.toString()}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccione nivel academico" />
                        </SelectTrigger>
                      </FormControl>

                      <SelectContent>
                        <SelectItem value="sin estudios">Sin Estudios</SelectItem>
                        <SelectItem value="primaria">Primaria</SelectItem>
                        <SelectItem value="básico">Básico</SelectItem>
                        <SelectItem value="diversificado">Diversificado</SelectItem>
                        <SelectItem value="técnico universitario">Técnico Universitario</SelectItem>
                        <SelectItem value="licenciatura incompleta">Licenciatura incompleta</SelectItem>
                        <SelectItem value="licenciatura">Licenciatura</SelectItem>
                        <SelectItem value="maestría">Maestría</SelectItem>
                        <SelectItem value="doctorado">Doctorado</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
                <FormField
                  control={form.control}
                  name="titulo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Titulo obtenido</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="fecha_inicio"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha de Inicio</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={field.value ?? ""}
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
                      <FormLabel>Fecha de Fin</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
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
              {deleteTarget?.nivel_academico} {deleteTarget?.titulo}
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

import {
  Avatar,
  // AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
// import { Badge } from '@/components/ui/badge';
import { ScrollArea } from "@/components/ui/scroll-area";
import PersonalSection from "./sections/PersonalSection";
import {
  useCollaboratorsQuery,
  useContactInformationMutation,
  usePersonalInformationMutation,
} from "@/queries/useCollaboratorQuery";
import type { Collaborator } from "@/interfaces/collaborator.interface";
import ContactSection from "./sections/ContactSection";
import EmergencyContactsSection from "./sections/EmergencyContactsSection";
import { Badge } from "@/components/ui/badge";
import EducationSection from "./sections/EducationSection";
import { Button } from "@/components/ui/button";
import { useState } from "react";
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
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { toInputDate } from "@/lib/handleDate";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import z from "zod";
import type { ColaboradorPlaza } from "@/interfaces/jobPositionEmpoyee";
import { toast } from "sonner";
// import WorkHistorySection from './sections/WorkHistorySection';
// import FamilySection from './sections/FamilySection';
// import VacationsSection from './sections/VacationsSection';
// import JustificationsSection from './sections/JustificationsSection';
// import type { Collaborator } from '@/interfaces/collaborator.interface';

const schema = z.object({
  fecha_fin: z.string().min(1, "Requerido"),
  motivo_retiro: z.string().min(1, "Requerido"),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  id: string;
  // onChange: (updated: Collaborator) => void;
}

function getInitials(name: string) {
  return name
    .split(",")
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

export default function CollaboratorProfile({ id }: Props) {
  const [openDelete, setOpenDelete] = useState(false);

  const { data } = useCollaboratorsQuery();
  const collaborator = data?.find((c) => c.id === id);
  const updatePersonalInformation = usePersonalInformationMutation(id);
  const updateContactInformation = useContactInformationMutation(id);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fecha_fin: "",
      motivo_retiro: "",
    },
  });

  const handlePersonalInformationUpdate = (payload: Partial<Collaborator>) => {
    updatePersonalInformation.mutate(payload);
  };

  const handleContactInformation = (payload: Partial<Collaborator>) => {
    updateContactInformation.mutate(payload);
  };

  const handleDeactivateCollaborator = (values: Partial<ColaboradorPlaza>) => {
    console.log(values);
    console.log(data?.find(c=>c.id===id))
    setOpenDelete(false)
    toast("Colaborador dado de baja correctamente.")
  };

  return (
    <div className="flex flex-col h-full">
      {collaborator ? (
        <div>
          <div className="flex items-center justify-between px-6 py-5 bg-white border-b rounded-lg shrink-0">
            <div className="flex items-center gap-6">
              <Avatar className="h-20 w-20 shrink-0">
                <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
                  {getInitials(
                    collaborator.nombres + " " + collaborator.apellidos,
                  )}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-bold text-foreground">
                  {collaborator.nombres} {collaborator.apellidos}
                </h1>

                <p className="text-sm text-muted-foreground">
                  {collaborator.puesto ?? "Sin asignar"}
                </p>

                <Badge
                  variant="secondary"
                  className={`w-fit ${
                    collaborator.instalacion ?? "bg-red-300"
                  }`}
                >
                  {collaborator.instalacion ?? "Sin asignar"}
                </Badge>

                <Badge
                  variant="secondary"
                  className={`w-fit ${
                    collaborator.es_activo ? "bg-green-300" : "bg-red-300"
                  }`}
                >
                  {collaborator.es_activo ? "Activo" : "Inactivo"}
                </Badge>
              </div>
            </div>

            <Button
              variant="destructive"
              type="button"
              onClick={() => setOpenDelete(true)}
            >
              Dar de baja
            </Button>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-6 @container">
              <div className="grid grid-cols-1 @lg:grid-cols-2 gap-6">
                <PersonalSection
                  data={collaborator}
                  onSave={handlePersonalInformationUpdate}
                />

                <ContactSection
                  data={collaborator.contacto}
                  onSave={handleContactInformation}
                />

                <EmergencyContactsSection
                  data={collaborator.contactos_emergencia}
                  colaborador_id={collaborator.id}
                />

                <EducationSection
                  data={collaborator.informacion_academica}
                  colaborador_id={collaborator.id}
                />
              </div>
            </div>
          </ScrollArea>
          <Dialog open={openDelete} onOpenChange={setOpenDelete}>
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
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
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
                      onClick={() => setOpenDelete(false)}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit">Guardar</Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        "no se encuentra el colaborador"
      )}
    </div>
  );
}

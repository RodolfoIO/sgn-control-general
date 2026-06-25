import { useState } from "react";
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
import DeactivateCollaborator from "./DeactivateCollaborator";
import AsignCollaborator from "./AsignCollaborator";
import { useAuthStore } from "@/store/auth.store";
import WorkHistorySection from "./sections/WorkHistorySection";
import ChildrenSection from "./sections/ChildrenSection";

// import VacationsSection from './sections/VacationsSection';
// import JustificationsSection from './sections/JustificationsSection';
// import type { Collaborator } from '@/interfaces/collaborator.interface';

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
  const user = useAuthStore((state) => state.user);
  const [openDelete, setOpenDelete] = useState(false);
  const [openAsign, setOpenAsign] = useState(false);

  const { data } = useCollaboratorsQuery();
  const collaborator = data?.find((c) => c.id === id);
  const updatePersonalInformation = usePersonalInformationMutation(id);
  const updateContactInformation = useContactInformationMutation(id);

  const handlePersonalInformationUpdate = (payload: Partial<Collaborator>) => {
    updatePersonalInformation.mutate(payload);
  };

  const handleContactInformation = (payload: Partial<Collaborator>) => {
    updateContactInformation.mutate(payload);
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
            <div className="flex flex-col gap-2">
              {user?.area === "desarrollo humano" && (
                <div>
                  <Button
                    className="bg-green-600"
                    disabled={
                      collaborator.puesto !== null && collaborator.es_activo
                    }
                    type="button"
                    onClick={() => setOpenAsign(true)}
                  >
                    Asignar plaza
                  </Button>

                  <Button
                    disabled={!collaborator.es_activo}
                    variant="destructive"
                    type="button"
                    onClick={() => setOpenDelete(true)}
                  >
                    Dar de baja
                  </Button>
                </div>
              )}
            </div>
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

                <WorkHistorySection 
                  data={collaborator.historial_plazas}
                />

                <ChildrenSection 
                  data={collaborator.hijos_colaborador}
                  colaborador_id={collaborator.id}
                />
              </div>
            </div>
          </ScrollArea>
          <DeactivateCollaborator
            collaborator={collaborator}
            open={openDelete}
            setOpen={setOpenDelete}
          />
          <AsignCollaborator
            collaborator={collaborator}
            open={openAsign}
            setOpen={setOpenAsign}
          />
        </div>
      ) : (
        "no se encuentra el colaborador"
      )}
    </div>
  );
}

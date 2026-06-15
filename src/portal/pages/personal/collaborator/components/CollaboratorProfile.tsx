import {
  Avatar,
  // AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
// import { Badge } from '@/components/ui/badge';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import PersonalSection from "./sections/PersonalSection";
import {
  useCollaboratorsQuery,
  useContactInformationMutation,
  usePersonalInformationMutation,
} from "@/queries/useCollaboratorQuery";
import type { Collaborator } from "@/interfaces/collaborator.interface";
import ContactSection from "./sections/ContactSection";
import EmergencyContactsSection from './sections/EmergencyContactsSection';
import { Badge } from "@/components/ui/badge";
// import EducationSection from './sections/EducationSection';
// import WorkHistorySection from './sections/WorkHistorySection';
// import FamilySection from './sections/FamilySection';
// import VacationsSection from './sections/VacationsSection';
// import JustificationsSection from './sections/JustificationsSection';
// import type { Collaborator } from '@/interfaces/collaborator.interface';

interface Props {
  id: string;
  // onChange: (updated: Collaborator) => void;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

export default function CollaboratorProfile({ id }: Props) {
  const { data: collaborator } = useCollaboratorsQuery(id);
  const updatePersonalInformation = usePersonalInformationMutation(id);
  const updateContactInformation = useContactInformationMutation(id);

  const handlePersonalInformationUpdate = async (payload: Partial<Collaborator>) => {
    
      
      await updatePersonalInformation.mutate(payload)
    
  };

  const handleContactInformation = async (payload: Partial<Collaborator>) => {
    await updateContactInformation.mutate(payload)
  }

  return (
    <div className="flex flex-col h-full">
      {collaborator ? (
        <div>
          <div className="flex items-center gap-6 px-6 py-5 bg-white border-b rounded-lg shrink-0">
            <Avatar className="h-20 w-20 shrink-0">
              {/* <AvatarImage src={collaborator.photoUrl} alt={collaborator.name} /> */}
              <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
                {getInitials(
                  collaborator[0].nombres + " " + collaborator[0].apellidos,
                )}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-bold text-foreground">
                {collaborator[0].nombres} {collaborator[0].apellidos}
              </h1>
              <p className="text-muted-foreground text-sm">{collaborator[0].puesto}</p>
              <Badge variant="secondary" className="w-fit">{collaborator[0].instalacion}</Badge>
            </div>
              <Badge variant="secondary" className={`w-fit ${collaborator[0].es_activo ? "bg-green-300": "bg-red-300"}`}>{collaborator[0].es_activo ? "Activo":"Inactivo"}</Badge>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-6 flex flex-col gap-5">
              <PersonalSection
                data={collaborator[0]}
                onSave={handlePersonalInformationUpdate}
              />
              <Separator />
               <ContactSection data={collaborator[0].contacto} onSave={handleContactInformation} />
          <Separator />
          <EmergencyContactsSection data={collaborator[0].contactos_emergencia} colaborador_id={collaborator[0].id} />
          <Separator />
          {/*
          <EducationSection data={collaborator[0].education} onSave={(d) => update('education', d)} />
          <Separator />
          <WorkHistorySection data={collaborator[0].workHistory} onSave={(d) => update('workHistory', d)} />
          <Separator />
          <FamilySection data={collaborator[0].familyMembers} onSave={(d) => update('familyMembers', d)} />
          <Separator />
          <VacationsSection data={collaborator[0].vacations} onSave={(d) => update('vacations', d)} />
          <Separator />
          <JustificationsSection data={collaborator[0].justifications} onSave={(d) => update('justifications', d)} /> */}
            </div>
          </ScrollArea>
        </div>
      ) : (
        "no se encuentra el colaborador"
      )}
    </div>
  );
}

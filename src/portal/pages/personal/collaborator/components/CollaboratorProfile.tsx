import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import type { Collaborator } from '../page/types';
import PersonalSection from './sections/PersonalSection';
import ContactSection from './sections/ContactSection';
import EducationSection from './sections/EducationSection';
import WorkHistorySection from './sections/WorkHistorySection';
import FamilySection from './sections/FamilySection';
import VacationsSection from './sections/VacationsSection';
import JustificationsSection from './sections/JustificationsSection';
import EmergencyContactsSection from './sections/EmergencyContactsSection';

interface Props {
  collaborator: Collaborator;
  onChange: (updated: Collaborator) => void;
}

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase();
}

export default function CollaboratorProfile({ collaborator, onChange }: Props) {
  const update = <K extends keyof Collaborator>(key: K, value: Collaborator[K]) =>
    onChange({ ...collaborator, [key]: value });

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-6 px-6 py-5 bg-white border-b rounded-lg shrink-0">
        <Avatar className="h-20 w-20 shrink-0">
          <AvatarImage src={collaborator.photoUrl} alt={collaborator.name} />
          <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
            {getInitials(collaborator.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground">{collaborator.name}</h1>
          <p className="text-muted-foreground text-sm">{collaborator.role}</p>
          <Badge variant="secondary" className="w-fit">{collaborator.department}</Badge>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6 flex flex-col gap-5">
          <PersonalSection data={collaborator.personal} onSave={(d) => update('personal', d)} />
          <Separator />
          <ContactSection data={collaborator.contact} onSave={(d) => update('contact', d)} />
          <Separator />
          <EducationSection data={collaborator.education} onSave={(d) => update('education', d)} />
          <Separator />
          <WorkHistorySection data={collaborator.workHistory} onSave={(d) => update('workHistory', d)} />
          <Separator />
          <EmergencyContactsSection data={collaborator.emergencyContacts} onSave={(d) => update('emergencyContacts', d)} />
          <Separator />
          <FamilySection data={collaborator.familyMembers} onSave={(d) => update('familyMembers', d)} />
          <Separator />
          <VacationsSection data={collaborator.vacations} onSave={(d) => update('vacations', d)} />
          <Separator />
          <JustificationsSection data={collaborator.justifications} onSave={(d) => update('justifications', d)} />
        </div>
      </ScrollArea>
    </div>
  );
}

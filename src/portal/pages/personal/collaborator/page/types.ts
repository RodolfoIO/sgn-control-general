export interface Education {
    id: string;
    institution: string;
    degree: string;
    field: string;
    startYear: number;
    endYear: number | null;
  }
  
  export interface WorkHistory {
    id: string;
    company: string;
    role: string;
    startDate: string;
    endDate: string | null;
    description: string;
  }
  
  export interface EmergencyContact {
    id: string;
    name: string;
    relationship: string;
    phone: string;
  }
  
  export interface FamilyMember {
    id: string;
    name: string;
    relationship: string;
    birthDate: string;
    dependent: boolean;
  }
  
  export interface Vacation {
    id: string;
    startDate: string;
    endDate: string;
    days: number;
    status: 'Approved' | 'Pending' | 'Rejected';
    notes: string;
  }
  
  export interface Justification {
    id: string;
    date: string;
    type: 'Late' | 'Absent';
    reason: string;
    status: 'Approved' | 'Pending' | 'Rejected';
  }
  
  export interface PersonalInfo {
    fullName: string;
    birthDate: string;
    gender: string;
    nationalId: string;
    nationality: string;
    maritalStatus: string;
  }
  
  export interface ContactInfo {
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
  }
  
  export interface Collaborator {
    id: string;
    name: string;
    role: string;
    department: string;
    photoUrl: string;
    personal: PersonalInfo;
    contact: ContactInfo;
    education: Education[];
    workHistory: WorkHistory[];
    emergencyContacts: EmergencyContact[];
    familyMembers: FamilyMember[];
    vacations: Vacation[];
    justifications: Justification[];
  }
  
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  cancelScheduledCollaboratorPosition,
  cancelScheduledCollaboratorTermination,
  createCollaborator,
  deactivateCollaborator,
  finalizeCollaboratorPosition,
  getCollaborators,
  reactivateCollaborator,
  updateContactInformation,
  updatePersonalInformation,
} from "@/api/personal/collaborator.api";

import {
  createEmergencyContact,
  deleteEmergencyContact,
  updateEmergencyContact,
} from "@/api/personal/emergencyContact.api";

import type {
  Collaborator,
  Contacto,
  ContactoEmergencia,
  Education,
  HijosColaborador,
} from "@/interfaces/personal/collaborator.interface";
import { createEducation, deleteEducation, updateEducation } from "@/api/personal/educationInformation.api";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";
import { createChild } from "@/api/personal/childInformation.api";

//
// 🔑 QUERY KEYS CENTRALIZADAS
//
export const collaboratorKeys = {
  all: ["collaborators"] as const,
  detail: (id: string) => ["collaborators", id] as const,
};

//
// 🧠 HOOK AUXILIAR: INVALIDACIÓN
//
const useInvalidateCollaborator = (id?: string) => {
  const queryClient = useQueryClient();

  return () => {
    queryClient.invalidateQueries({
      queryKey: collaboratorKeys.detail(id ?? "all"),
    });
  };
};

//
// 📥 QUERY
//
export const useCollaboratorsQuery = (id?: string) => {
  return useQuery({
    queryKey: collaboratorKeys.detail(id ?? "all"),
    queryFn: () => getCollaborators(id),
    staleTime: 1000 * 60 * 60, // 1 hora
    retry: false,
  });
};

//
// ✏️ PERSONAL INFORMATION
//
export const usePersonalInformationMutation = (id: string) => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<Collaborator>) =>
      updatePersonalInformation(payload, id),
    onSuccess: invalidate,
  });
};

//
// ✏️ CONTACT INFORMATION
//
export const useContactInformationMutation = (id: string) => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<Contacto>) =>
      updateContactInformation(payload, id),
    onSuccess: invalidate,
  });
};

//
// ➕ CREATE COLLABORATOR
//
export const useCreateCollaboratorMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<Collaborator>) =>
      createCollaborator(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: collaboratorKeys.all,
      });
    },
  });
};

//
// ➕ CREATE EMERGENCY CONTACT
//
export const useCreateEmergencyContactMutation = (id: string) => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<ContactoEmergencia>) =>
      createEmergencyContact(payload, id),
    onSuccess: invalidate,
  });
};

//
// ✏️ UPDATE EMERGENCY CONTACT
//
export const useUpdateEmergencyContactMutation = () => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<ContactoEmergencia>) =>
      updateEmergencyContact(payload),
    onSuccess: invalidate,
  });
};

//
// 🗑 DELETE EMERGENCY CONTACT
//
export const useDeleteEmergencyContactMutation = () => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (contacto_emergencia_id: string) =>
      deleteEmergencyContact(contacto_emergencia_id),
    onSuccess: invalidate,
  });
};


//
// ➕ CREATE EMERGENCY CONTACT
//
export const useCreateEducationMutation = (id: string) => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<Education>) =>
      createEducation(payload, id),
    onSuccess: invalidate,
  });
};

//
// ✏️ UPDATE EMERGENCY CONTACT
//
export const useUpdateEducationMutation = () => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<Education>) =>
      updateEducation(payload),
    onSuccess: invalidate,
  });
};

//
// 🗑 DELETE EMERGENCY CONTACT
//
export const useDeleteEducationMutation = () => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (contacto_emergencia_id: string) =>
      deleteEducation(contacto_emergencia_id),
    onSuccess: invalidate,
  });
};

//
// ➕ DEACTIVATE COLLABORATOR
//
export const useUpdateCollaboratorJobPositionMutation = (colaborador_plaza_id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<ColaboradorPlaza>) =>
      finalizeCollaboratorPosition(colaborador_plaza_id, {
        fecha_fin: payload.fecha_fin,
        motivo_retiro: payload.motivo_retiro,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collaboratorKeys.all });
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
};

export const useDeactivateCollaboratorMutation = (colaborador_id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<ColaboradorPlaza>) =>
      deactivateCollaborator(colaborador_id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collaboratorKeys.all });
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
};

export const useCancelScheduledPositionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      colaborador_plaza_id,
      motivo,
    }: {
      colaborador_plaza_id: string;
      motivo: string;
    }) => cancelScheduledCollaboratorPosition(colaborador_plaza_id, motivo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collaboratorKeys.all });
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
};

export const useCancelScheduledTerminationMutation = (colaborador_id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (motivo: string) =>
      cancelScheduledCollaboratorTermination(colaborador_id, motivo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collaboratorKeys.all });
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
};

export const useReactivateCollaboratorMutation = (colaborador_id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (motivo: string) =>
      reactivateCollaborator(colaborador_id, motivo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collaboratorKeys.all });
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
};

//
// ➕ CREATE CHILDREN
//
export const useCreateChildrenMutation = (id: string) => {
  const invalidate = useInvalidateCollaborator();

  return useMutation({
    mutationFn: (payload: Partial<HijosColaborador>) =>
      createChild(payload, id),
    onSuccess: invalidate,
  });
};

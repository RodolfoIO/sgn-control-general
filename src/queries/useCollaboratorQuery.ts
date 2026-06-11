import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createCollaborator, getCollaborators, updateContactInformation, updatePersonalInformation } from "@/api/collaborator.api";
import type { Collaborator } from "@/interfaces/collaborator.interface";

export const useCollaboratorsQuery = (id?: string) => {
  return useQuery({
    queryKey: ["collaborators", id],
    queryFn: () => getCollaborators(id),
    staleTime: 1000 * 60 * 3600,
    retry: false
  });
};

export const usePersonalInformationMutation = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: Partial<Collaborator>) => updatePersonalInformation(payload,id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collaborators",id] });
    },
  })
}

export const useContactInformationMutation = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: Partial<Collaborator>) => updateContactInformation(payload,id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collaborators",id] });
    },
  })
}

export const useCreateCollaboratorMutation = () => {
  return useMutation({
    mutationFn: (payload: Partial<Collaborator>) => createCollaborator(payload),
  })
}
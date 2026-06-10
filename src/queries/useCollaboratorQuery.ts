import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCollaborators, updatePersonalInformation } from "@/api/collaborator.api";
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
    mutationFn: (payload: Collaborator) => updatePersonalInformation(payload,id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collaborators",id] });
    },
  })
}
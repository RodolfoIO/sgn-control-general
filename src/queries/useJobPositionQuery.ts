import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createJobPosition, getJobPosition } from "@/api/jobPosition.api";
import type { JobPosition } from "@/interfaces/jobPosition";

export const useJobPositionQuery = (instalacion: string) => {
  return useQuery({
    queryKey: ["job-positions", instalacion],
    queryFn: () => getJobPosition(instalacion),
    staleTime: 1000 * 60 * 3600,
  });
};

export const useAddJobPositionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (position: Omit<JobPosition, "id">[]) => createJobPosition(position),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
}
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createJobTitle,
  deactivateJobTitle,
  fetchAllJobTitles,
  fetchJobTitle,
} from "@/api/personal/jobTitle.api";
import type { NewJobTitle } from "@/interfaces/personal/jobTitle.interface";

export const useJobTitleQuery = () => {
  return useQuery({
    queryKey: ["job-titles"],
    queryFn: fetchJobTitle,
    staleTime: 1000 * 60 * 3600,
  });
};

export const useAllJobTitlesQuery = () => {
  return useQuery({
    queryKey: ["job-titles", "all"],
    queryFn: fetchAllJobTitles,
    staleTime: 1000 * 60 * 15,
  });
};

export const useCreateJobTitleMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobTitle: NewJobTitle) => createJobTitle(jobTitle),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-titles"] });
    },
  });
};

export const useDeactivateJobTitleMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deactivateJobTitle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-titles"] });
    },
  });
};

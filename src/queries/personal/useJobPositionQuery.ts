import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createJobPosition,
  createJobPositionEmployee,
  deactivateJobPosition,
  getAllJobPositions,
  getAvailableJobPositions,
  getJobPosition,
  getRenglones,
  updateJobPosition,
} from "@/api/personal/jobPosition.api";
import type {
  JobPosition,
  JobPositionUpdate,
} from "@/interfaces/personal/jobPosition";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";

export const useJobPositionQuery = (instalacion: string) => {
  return useQuery({
    queryKey: ["job-positions", instalacion],
    queryFn: () => getJobPosition(instalacion),
    staleTime: 1000 * 60 * 3600,
  });
};

export const useAvailableJobPositionsQuery = (
  instalacion: string,
  fecha: string,
) => {
  return useQuery({
    queryKey: ["job-positions", "available", instalacion, fecha],
    queryFn: () => getAvailableJobPositions(instalacion, fecha),
    enabled: Boolean(instalacion && fecha),
    staleTime: 1000 * 60 * 5,
  });
};

export const useAllJobPositionsQuery = () => {
  return useQuery({
    queryKey: ["job-positions", "report"],
    queryFn: getAllJobPositions,
    staleTime: 1000 * 60 * 15,
  });
};

export const useRenglonQuery = () => {
  return useQuery({
    queryKey: ["renglones"],
    queryFn: getRenglones,
    staleTime: 1000 * 60 * 3600,
  });
};

export const useAddJobPositionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (position: Omit<JobPosition, "id">[]) =>
      createJobPosition(position),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
      queryClient.invalidateQueries({ queryKey: ["collaborators"] });
    },
  });
};

export const useJobPositionEmployeeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<ColaboradorPlaza, "id">) => createJobPositionEmployee(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
      queryClient.invalidateQueries({ queryKey: ["collaborators"] });
    },
  });
}

export const useDeactivateJobPositionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deactivateJobPosition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
      queryClient.invalidateQueries({ queryKey: ["collaborators"] });
    },
  });
};

export const useUpdateJobPositionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: JobPositionUpdate }) =>
      updateJobPosition(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
      queryClient.invalidateQueries({ queryKey: ["collaborators"] });
    },
  });
};

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createJobPosition,
  createJobPositionEmployee,
  getJobPosition,
  getRenglones,
} from "@/api/personal/jobPosition.api";
import type { JobPosition } from "@/interfaces/personal/jobPosition";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";

export const useJobPositionQuery = (instalacion: string) => {
  return useQuery({
    queryKey: ["job-positions", instalacion],
    queryFn: () => getJobPosition(instalacion),
    staleTime: 1000 * 60 * 3600,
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
    },
  });
};

export const useJobPositionEmployeeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<ColaboradorPlaza, "id">) => createJobPositionEmployee(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-positions"] });
    },
  });
}
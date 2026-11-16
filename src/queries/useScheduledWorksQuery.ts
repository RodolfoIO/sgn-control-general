import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createScheduledWorkSupervisor,
  deleteScheduledWork,
  fetchScheduledWorkOverlaps,
  fetchScheduledWorkSupervisors,
  fetchScheduledWorks,
  saveScheduledWork,
  updateScheduledWorkRealDates,
  updateScheduledWorkScheduledDates,
} from "@/api/scheduledWorks.api";
import type { ScheduledWorkFilters, ScheduledWorkInput, ScheduledWorkScheduledDatesInput } from "@/interfaces/scheduledWork.interface";

const SCHEDULED_WORKS_KEY = ["scheduled-infrastructure-works"] as const;

export const useScheduledWorksQuery = (filters: ScheduledWorkFilters) =>
  useQuery({
    queryKey: [...SCHEDULED_WORKS_KEY, filters],
    queryFn: () => fetchScheduledWorks(filters),
    enabled: filters.facilityIds.length > 0 && !(filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo),
  });

export const useScheduledWorkSupervisorsQuery = () =>
  useQuery({
    queryKey: [...SCHEDULED_WORKS_KEY, "supervisors"],
    queryFn: fetchScheduledWorkSupervisors,
    staleTime: 1000 * 60 * 30,
  });

export const useCreateScheduledWorkSupervisorMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createScheduledWorkSupervisor,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...SCHEDULED_WORKS_KEY, "supervisors"] }),
  });
};

export const useScheduledWorkOverlapsMutation = () =>
  useMutation({
    mutationFn: ({ instalacionId, fechaInicio, fechaFin, excludeId }: {
      instalacionId: string;
      fechaInicio: string;
      fechaFin: string;
      excludeId?: string;
    }) => fetchScheduledWorkOverlaps(instalacionId, fechaInicio, fechaFin, excludeId),
  });

export const useSaveScheduledWorkMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ values, forceOverlap }: { values: ScheduledWorkInput; forceOverlap?: boolean }) =>
      saveScheduledWork(values, forceOverlap),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_WORKS_KEY }),
  });
};

export const useUpdateScheduledWorkRealDatesMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fechaRealInicio, fechaRealFin }: {
      id: string;
      fechaRealInicio: string | null;
      fechaRealFin: string | null;
    }) => updateScheduledWorkRealDates(id, fechaRealInicio, fechaRealFin),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_WORKS_KEY }),
  });
};

export const useUpdateScheduledWorkScheduledDatesMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ values, forceOverlap }: { values: ScheduledWorkScheduledDatesInput; forceOverlap?: boolean }) =>
      updateScheduledWorkScheduledDates(values, forceOverlap),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_WORKS_KEY }),
  });
};

export const useDeleteScheduledWorkMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteScheduledWork,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_WORKS_KEY }),
  });
};

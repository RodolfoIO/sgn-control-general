import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  changeMaintenanceProgramacionResponsible,
  changeMaintenanceWorkStatus,
  fetchMaintenanceCatalogs,
  fetchMaintenanceEligibleAreas,
  fetchMaintenanceHistory,
  fetchMaintenanceProgramaciones,
  fetchMaintenanceResponsibles,
  finalizeMaintenanceProgramacion,
  saveMaintenanceProgramacion,
  saveMaintenanceWork,
  type MaintenanceProgrammingQueryFilters,
} from "@/api/functionalMaintenance.api";
import type {
  MaintenanceFinalizeInput,
  MaintenanceProgramacionInput,
  MaintenanceReassignInput,
  MaintenanceWorkInput,
} from "@/interfaces/functionalMaintenance.interface";

const MAINTENANCE_KEY = ["functionalMaintenance"] as const;

export const useMaintenanceCatalogsQuery = () =>
  useQuery({
    queryKey: [...MAINTENANCE_KEY, "catalogs"],
    queryFn: fetchMaintenanceCatalogs,
    staleTime: 1000 * 60 * 30,
  });

export const useMaintenanceProgramacionesQuery = (
  filters: MaintenanceProgrammingQueryFilters,
) =>
  useQuery({
    queryKey: [...MAINTENANCE_KEY, "programming", filters],
    queryFn: () => fetchMaintenanceProgramaciones(filters),
    enabled: Boolean(filters.instalacionId),
    staleTime: 1000 * 60,
  });

export const useMaintenanceResponsiblesQuery = (
  instalacionId: string,
  enabled = true,
) =>
  useQuery({
    queryKey: [...MAINTENANCE_KEY, "responsibles", instalacionId],
    queryFn: () => fetchMaintenanceResponsibles(instalacionId),
    enabled: Boolean(instalacionId) && enabled,
    staleTime: 1000 * 60 * 5,
  });

export const useMaintenanceEligibleAreasQuery = (
  instalacionId: string,
  trabajoId: string,
  programacionId: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: [
      ...MAINTENANCE_KEY,
      "eligibleAreas",
      instalacionId,
      trabajoId,
      programacionId ?? "new",
    ],
    queryFn: () =>
      fetchMaintenanceEligibleAreas(instalacionId, trabajoId, programacionId),
    enabled: Boolean(instalacionId && trabajoId) && enabled,
    staleTime: 1000 * 60 * 5,
  });

export const useMaintenanceHistoryQuery = (
  programacionId: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: [...MAINTENANCE_KEY, "history", programacionId],
    queryFn: () => fetchMaintenanceHistory(programacionId as string),
    enabled: Boolean(programacionId) && enabled,
    staleTime: 0,
  });

const invalidateMaintenance = (
  queryClient: ReturnType<typeof useQueryClient>,
) => queryClient.invalidateQueries({ queryKey: MAINTENANCE_KEY });

export const useSaveMaintenanceWorkMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceWorkInput) => saveMaintenanceWork(input),
    onSuccess: () => invalidateMaintenance(queryClient),
  });
};

export const useChangeMaintenanceWorkStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeMaintenanceWorkStatus(id, active),
    onSuccess: () => invalidateMaintenance(queryClient),
  });
};

export const useSaveMaintenanceProgramacionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceProgramacionInput) =>
      saveMaintenanceProgramacion(input),
    onSuccess: () => invalidateMaintenance(queryClient),
  });
};

export const useFinalizeMaintenanceProgramacionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceFinalizeInput) =>
      finalizeMaintenanceProgramacion(input),
    onSuccess: () => invalidateMaintenance(queryClient),
  });
};

export const useChangeMaintenanceResponsibleMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceReassignInput) =>
      changeMaintenanceProgramacionResponsible(input),
    onSuccess: () => invalidateMaintenance(queryClient),
  });
};

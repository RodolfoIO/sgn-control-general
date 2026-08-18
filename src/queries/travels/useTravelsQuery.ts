import {
  createInformFacility,
  createInformFacilityReport,
  createNewInform,
  deleteInformFacility,
  deleteInformFacilityReport,
  getConfirmedTravelInforms,
  getTravelInform,
  getTravelInforms,
  confirmTravelInform,
  updateInformFacilityReport,
} from "@/api/travels/informs.api";
import type {
  TravelInform,
  TravelInformFacility,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const travelInformKeys = {
  all: ["travel-informs"] as const,

  lists: () => [...travelInformKeys.all, "list"] as const,

  list: (colaboradorId?: string) =>
    [...travelInformKeys.lists(), colaboradorId] as const,

  detail: (informId: string) =>
    [...travelInformKeys.all, "detail", informId] as const,

  confirmed: () => [...travelInformKeys.all, "confirmed"] as const,
};

const refreshTravelInforms = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: travelInformKeys.all });

const updateCachedTravelInforms = (
  queryClient: ReturnType<typeof useQueryClient>,
  updater: (inform: TravelInform) => TravelInform,
) => {
  queryClient.setQueriesData<TravelInform | TravelInform[]>(
    { queryKey: travelInformKeys.all },
    (cached) => {
      if (!cached) return cached;
      return Array.isArray(cached)
        ? cached.map(updater)
        : updater(cached);
    },
  );
};

export const useAddNewInformMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newInformData: Partial<TravelInform>) =>
      createNewInform(newInformData),

    onSuccess: async () => {
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useGetTravelInformsQuery = (
  colaborador_id?: string,
) => {
  return useQuery({
    queryKey: travelInformKeys.list(colaborador_id),
    queryFn: () => getTravelInforms(colaborador_id),
    retry: false,
    staleTime: 30_000,
  });
};

export const useGetConfirmedTravelInformsQuery = () => {
  return useQuery({
    queryKey: travelInformKeys.confirmed(),
    queryFn: getConfirmedTravelInforms,
    retry: false,
    staleTime: 30_000,
  });
};

export const useGetTravelInformQuery = (informId?: string) => {
  return useQuery({
    queryKey: travelInformKeys.detail(informId ?? ""),
    queryFn: () => getTravelInform(informId!),
    enabled: !!informId,
    retry: false,
    staleTime: 30_000,
  });
};

export const useAddNewInformFacilityMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newFacility: Partial<TravelInformFacility>) =>
      createInformFacility(newFacility),

    onSuccess: async () => {
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useAddNewInformFacilityReportMutation = (
  informe_instalacion_id: string,
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newReport: Partial<TravelInformReport>) =>
      createInformFacilityReport({
        ...newReport,
        informe_instalacion_id,
      }),

    onSuccess: async () => {
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useUpdateInformFacilityReportMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (report: Partial<TravelInformReport>) =>
      updateInformFacilityReport(report),

    onSuccess: async () => {
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useDeleteInformFacilityReportMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (report: TravelInformReport) => deleteInformFacilityReport(report.id),
    onSuccess: async (_, report) => {
      updateCachedTravelInforms(queryClient, (inform) => ({
        ...inform,
        informe_instalacion: inform.informe_instalacion?.map((facility) =>
          facility.id === report.informe_instalacion_id
            ? {
                ...facility,
                reportes: facility.reportes?.filter(
                  (item) => item.id !== report.id,
                ),
              }
            : facility,
        ),
      }));
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useDeleteInformFacilityMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (facility: TravelInformFacility) => deleteInformFacility(facility.id),
    onSuccess: async (_, facility) => {
      updateCachedTravelInforms(queryClient, (inform) => ({
        ...inform,
        informe_instalacion: inform.informe_instalacion?.filter(
          (item) => item.id !== facility.id,
        ),
      }));
      await refreshTravelInforms(queryClient);
    },
  });
};

export const useConfirmTravelInformMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: confirmTravelInform,
    onSuccess: async () => {
      await refreshTravelInforms(queryClient);
    },
  });
};

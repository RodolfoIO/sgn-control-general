import {
  createInformFacility,
  createInformFacilityReport,
  createNewInform,
  getTravelInformFacility,
  getTravelInformFacilityReport,
  getTravelInforms,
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

  facilities: (informId: string) =>
    [...travelInformKeys.all, "facilities", informId] as const,

  reports: (facilityId: string) =>
    [...travelInformKeys.all, "reports", facilityId] as const,
};



export const useAddNewInformMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newInformData: Partial<TravelInform>) =>
      createNewInform(newInformData),

    onSuccess: (newInform) => {
      queryClient.setQueryData<TravelInform[]>(
        travelInformKeys.list(newInform.colaborador_id),
        (old = []) => [...old, newInform],
      );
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
    staleTime: Infinity,
  });
};

export const useGetTravelInformsFacilityQuery = (
  informe_id: string,
) => {
  return useQuery({
    queryKey: travelInformKeys.facilities(informe_id),
    queryFn: () => getTravelInformFacility(informe_id),
    enabled: !!informe_id,
    retry: false,
    staleTime: Infinity,
  });
};

export const useAddNewInformFacilityMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newFacility: Partial<TravelInformFacility>) =>
      createInformFacility(newFacility),

    onSuccess: (facility) => {
      queryClient.setQueryData<TravelInformFacility[]>(
        travelInformKeys.facilities(facility.informe_id),
        (old = []) => [...old, facility],
      );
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

    onSuccess: (report) => {
      queryClient.setQueryData<TravelInformReport[]>(
        travelInformKeys.reports(informe_instalacion_id),
        (old = []) => [...old, report],
      );
      queryClient.invalidateQueries({
        queryKey: travelInformKeys.lists(),
      });
    },
  });
};

export const useUpdateInformFacilityReportMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (report: Partial<TravelInformReport>) =>
      updateInformFacilityReport(report),

    onSuccess: (updatedReport) => {
      queryClient.setQueryData<TravelInformReport[]>(
        travelInformKeys.reports(updatedReport.informe_instalacion_id),
        (old) => {
          if (!old) return [];
        
          return old.map((report) =>
            report.id === updatedReport.id
              ? updatedReport
              : report,
          );
        }
      );
      queryClient.invalidateQueries({
        queryKey: travelInformKeys.lists(),
      });
    },
  });
};

export const useGetTravelInformFacilityReportQuery = (
  informe_instalacion_id: string,
) => {
  return useQuery({
    queryKey: travelInformKeys.reports(informe_instalacion_id),
    queryFn: () =>
      getTravelInformFacilityReport(informe_instalacion_id),
    enabled: !!informe_instalacion_id,
    retry: false,
    staleTime: Infinity,
  });
};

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

export const useAddNewInformMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newInformData: Partial<TravelInform>) =>
      createNewInform(newInformData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel-informs"] });
    },
  });
};

export const useGetTravelInformsQuery = (colaborador_id?: string) => {
  return useQuery({
    queryKey: ["travel-informs"],
    queryFn: ()=>getTravelInforms(colaborador_id),
    retry: false,
    staleTime: 1000 * 60 * 3600,
  });
};

export const useGetTravelInformsFacilityQuery = (
  informe_id: string,
) => {
  return useQuery({
    queryKey: ["travel-informs-facility"],
    queryFn: () => getTravelInformFacility(informe_id),
    retry: false,
    staleTime: 1000 * 60 * 3600,
  });
};

export const useAddNewInformFacilityMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newInformFacilityData: Partial<TravelInformFacility>) =>
      createInformFacility(newInformFacilityData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel-informs-facility"] });
    },
  });
};

export const useAddNewInformFacilityReportMutation = (informe_instalacion_id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newInformFacilityData: Partial<TravelInformReport>) =>
      createInformFacilityReport({...newInformFacilityData,informe_instalacion_id}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel-informs-facility-report"] });
    },
  });
};

export const useUpdateInformFacilityReportMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reportInformation: Partial<TravelInformReport>) => updateInformFacilityReport(reportInformation),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["travel-informs-facility-report"] });
    },
  });
};

export const useGetTravelInformFacilityReportQuery = (
  informe_instalacion_id: string,
) => {
  return useQuery({
    queryKey: ["travel-informs-facility-report",informe_instalacion_id],
    queryFn: () => getTravelInformFacilityReport(informe_instalacion_id),
    retry: false,
    staleTime: 1000 * 60 * 3600,
  });
};

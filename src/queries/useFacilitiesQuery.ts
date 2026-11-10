import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  changeFacilityStatus,
  fetchFacilities,
  fetchFacilitiesForManagement,
  fetchFacilityCatalogs,
  saveFacility,
} from "@/api/facilities.api";
import type { FacilityFormInput } from "@/interfaces/facilities.interface";

const FACILITIES_KEY = ["facilities"] as const;

export const useFacilitiesQuery = () => {
  return useQuery({
    queryKey: FACILITIES_KEY,
    queryFn: fetchFacilities,
    staleTime: 1000 * 60 * 3600,
  });
};

export const useActiveFacilitiesQuery = () => {
  return useQuery({
    queryKey: FACILITIES_KEY,
    queryFn: fetchFacilities,
    staleTime: 1000 * 60 * 3600,
    select: (facilities) => facilities.filter((facility) => facility.es_activo),
  });
};

export const useFacilitiesManagementQuery = () => {
  return useQuery({
    queryKey: [...FACILITIES_KEY, "management"],
    queryFn: fetchFacilitiesForManagement,
    staleTime: 1000 * 60 * 5,
  });
};

export const useFacilityCatalogsQuery = () => {
  return useQuery({
    queryKey: [...FACILITIES_KEY, "catalogs"],
    queryFn: fetchFacilityCatalogs,
    staleTime: 1000 * 60 * 60,
  });
};

export const useSaveFacilityMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: FacilityFormInput) => saveFacility(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FACILITIES_KEY }),
  });
};

export const useChangeFacilityStatusMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeFacilityStatus(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FACILITIES_KEY }),
  });
};

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  changeAreaTypeStatus,
  changeAreaElementStatus,
  changeElementSubcategoryStatus,
  changeElementTypeStatus,
  changeFacilityAreaStatus,
  fetchAreaCatalogs,
  fetchFacilityAreaSummary,
  fetchFacilityAreas,
  saveAreaElement,
  saveAreaType,
  saveElementSubcategory,
  saveElementType,
  saveFacilityArea,
} from "@/api/facilityAreas.api";
import type {
  AreaElementInput,
  AreaTypeInput,
  ElementSubcategoryInput,
  ElementTypeInput,
  FacilityAreaInput,
} from "@/interfaces/facilityAreas.interface";

const AREA_KEY = ["facilityAreas"] as const;

export const useFacilityAreasQuery = (instalacionId: string) =>
  useQuery({
    queryKey: [...AREA_KEY, instalacionId],
    queryFn: () => fetchFacilityAreas(instalacionId),
    enabled: Boolean(instalacionId),
    staleTime: 1000 * 60 * 5,
  });

export const useFacilityAreaSummaryQuery = () =>
  useQuery({
    queryKey: [...AREA_KEY, "summary"],
    queryFn: fetchFacilityAreaSummary,
    staleTime: 1000 * 60 * 5,
  });

export const useAreaCatalogsQuery = () =>
  useQuery({
    queryKey: [...AREA_KEY, "catalogs"],
    queryFn: fetchAreaCatalogs,
    staleTime: 1000 * 60 * 30,
  });

const invalidateAreas = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: AREA_KEY });

export const useSaveFacilityAreaMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: FacilityAreaInput) => saveFacilityArea(input),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useChangeFacilityAreaStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeFacilityAreaStatus(id, active),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useSaveAreaElementMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AreaElementInput) => saveAreaElement(input),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useChangeAreaElementStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeAreaElementStatus(id, active),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useSaveElementTypeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ElementTypeInput) => saveElementType(input),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useChangeElementTypeStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeElementTypeStatus(id, active),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useSaveElementSubcategoryMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ElementSubcategoryInput) => saveElementSubcategory(input),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useChangeElementSubcategoryStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeElementSubcategoryStatus(id, active),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useSaveAreaTypeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AreaTypeInput) => saveAreaType(input),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

export const useChangeAreaTypeStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      changeAreaTypeStatus(id, active),
    onSuccess: () => invalidateAreas(queryClient),
  });
};

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchDafaRequestAssignments,
  fetchDafaRequests,
  fetchLinkedDafaRequestIds,
  fetchPendingDafaRequests,
  saveDafaRequestAssignment,
} from "@/api/events/dafaRequests.api";
import type { DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import { fetchDafaFacilityNames } from "@/api/facilities.api";

const DAFA_KEY = ["dafa-requests"] as const;

export const useDafaRequestsQuery = (dateFrom: string, dateTo: string) =>
  useQuery({
    queryKey: [...DAFA_KEY, dateFrom, dateTo],
    queryFn: () => fetchDafaRequests(dateFrom, dateTo),
    enabled: Boolean(dateFrom && dateTo && dateFrom <= dateTo),
    retry: false,
  });

export const useDafaRequestAssignmentsQuery = (requests: DafaRequest[] | undefined) => {
  const requestIds = (requests ?? []).map((request) => request.solicitud);
  return useQuery({
    queryKey: [...DAFA_KEY, "assignments", requestIds],
    queryFn: () => fetchDafaRequestAssignments(requestIds),
    enabled: Boolean(requests),
  });
};

export const useLinkedDafaRequestIdsQuery = () =>
  useQuery({
    queryKey: [...DAFA_KEY, "linked-event-ids"],
    queryFn: fetchLinkedDafaRequestIds,
  });

export const useDafaFacilityNamesQuery = (facilityIds: string[]) =>
  useQuery({
    queryKey: [...DAFA_KEY, "facility-names", facilityIds],
    queryFn: () => fetchDafaFacilityNames(facilityIds),
    enabled: facilityIds.length > 0,
    staleTime: 1000 * 60 * 60,
  });

export const usePendingDafaRequestsQuery = () =>
  useQuery({
    queryKey: [...DAFA_KEY, "pending"],
    queryFn: fetchPendingDafaRequests,
  });

export const useSaveDafaRequestAssignmentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ request, instalacionId, fechaInicio, fechaFin }: {
      request: DafaRequest;
      instalacionId: string;
      fechaInicio: string;
      fechaFin: string;
    }) => saveDafaRequestAssignment(request, instalacionId, fechaInicio, fechaFin),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DAFA_KEY }),
  });
};

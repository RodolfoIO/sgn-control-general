import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAuthorizedEvent,
  createEventType,
  createEventEntityType,
  deleteAuthorizedEvent,
  fetchAuthorizedEvents,
  fetchEventEntityTypes,
  fetchEventTypes,
  fetchSports,
  updateAuthorizedEvent,
} from "@/api/events/authorizedEvents.api";
import type { AuthorizedEventInput } from "@/interfaces/events/authorizedEvent.interface";
import type { AuthorizedEventFilters } from "@/api/events/authorizedEvents.api";
import { usePendingDafaRequestsQuery } from "@/queries/events/useDafaRequestsQuery";

const EVENTS_KEY = ["authorized-events"] as const;
const retryEventQuery = (failureCount: number, error: unknown) => {
  if (error && typeof error === "object" && "code" in error && error.code === "PGRST106") {
    return false;
  }
  return failureCount < 3;
};

export const useSportsQuery = () =>
  useQuery({
    queryKey: [...EVENTS_KEY, "sports"],
    queryFn: fetchSports,
    staleTime: Infinity,
    retry: retryEventQuery,
  });

export const useEventTypesQuery = () =>
  useQuery({
    queryKey: [...EVENTS_KEY, "event-types"],
    queryFn: fetchEventTypes,
    staleTime: Infinity,
    retry: retryEventQuery,
  });

export const useCreateEventTypeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEventType,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...EVENTS_KEY, "event-types"] }),
  });
};

export const useEventEntityTypesQuery = () =>
  useQuery({
    queryKey: [...EVENTS_KEY, "event-entity-types"],
    queryFn: fetchEventEntityTypes,
    staleTime: Infinity,
    retry: retryEventQuery,
  });

export const useCreateEventEntityTypeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEventEntityType,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...EVENTS_KEY, "event-entity-types"] }),
  });
};

export const useAuthorizedEventsQuery = (filters: AuthorizedEventFilters) =>
  useQuery({
    queryKey: [...EVENTS_KEY, filters],
    queryFn: () => fetchAuthorizedEvents(filters),
    enabled: filters.facilityIds.length > 0 &&
      !(filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo),
    retry: retryEventQuery,
  });

export { usePendingDafaRequestsQuery };

export const useCreateAuthorizedEventMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ values, forceOverlap }: { values: AuthorizedEventInput; forceOverlap?: boolean }) =>
      createAuthorizedEvent(values, forceOverlap),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: EVENTS_KEY }),
        queryClient.invalidateQueries({ queryKey: ["dafa-requests"] }),
      ]);
    },
  });
};

export const useUpdateAuthorizedEventMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values, forceOverlap }: { id: string; values: AuthorizedEventInput; forceOverlap?: boolean }) =>
      updateAuthorizedEvent(id, values, forceOverlap),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: EVENTS_KEY }),
  });
};

export const useDeleteAuthorizedEventMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAuthorizedEvent,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: EVENTS_KEY }),
        queryClient.invalidateQueries({ queryKey: ["dafa-requests"] }),
      ]);
    },
  });
};

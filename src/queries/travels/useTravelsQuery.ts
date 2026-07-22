import { createNewInform, getTravelInforms } from "@/api/travels/informs.api";
import type { NewTravelInformData } from "@/interfaces/travels/travelInforms.interface";
import { travelInformMapper } from "@/mappers/travelInform.mapper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const useAddNewInformMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (newInformData: NewTravelInformData) =>
        createNewInform(newInformData),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["travel-informs"] });
      },
    });
  };

export const useGetTravelInformsQuery = () => {
  return useQuery({
    queryKey: ["travel-informs"],
    queryFn: () => getTravelInforms(),
    retry: false,
    staleTime: 1000 * 60 * 3600,
  });
};

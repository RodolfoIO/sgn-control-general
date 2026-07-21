import { createNewInform, getTravelInforms } from "@/api/travels/informs.api";
import type { NewTravelInformData } from "@/interfaces/travels/travelInforms.interface";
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

export const useGetTravelInformsQuery = (informe_id?: string) => {
  return useQuery({
    queryKey: ["travel-informs"],
    queryFn: () => getTravelInforms(informe_id),
    staleTime: 1000 * 60 * 3600,
  });
};

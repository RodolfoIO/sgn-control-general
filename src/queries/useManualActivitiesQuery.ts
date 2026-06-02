import { useQuery } from "@tanstack/react-query";
import { fetchManualActivities } from "@/api/manualAtivities.api";

export const useManualActivitiesQuery = () => {
  return useQuery({
    queryKey: ["manual-activities"],
    queryFn: fetchManualActivities,
    staleTime: 1000 * 60 * 36000,
  });
};
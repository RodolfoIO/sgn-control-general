import { useQuery } from "@tanstack/react-query";
import { fetchFacilities } from "@/api/facilities.api";

export const useFacilitiesQuery = () => {
  return useQuery({
    queryKey: ["facilities"],
    queryFn: fetchFacilities,
    staleTime: 1000 * 60 * 3600,
  });
};
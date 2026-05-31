import { useQuery } from "@tanstack/react-query";
import { fetchJobPositions } from "@/api/jobPositions.api";

export const useJobPositionsQuery = () => {
  return useQuery({
    queryKey: ["job-positions"],
    queryFn: fetchJobPositions,
    staleTime: 1000 * 60 * 3600,
  });
};
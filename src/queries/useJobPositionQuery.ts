import { useQuery } from "@tanstack/react-query";
import { fetchJobPosition } from "@/api/jobPosition";

export const useJobPositionQuery = (instalacion: string) => {
  return useQuery({
    queryKey: ["job-positions", instalacion],
    queryFn: () => fetchJobPosition(instalacion),
    staleTime: 1000 * 60 * 3600,
  });
};
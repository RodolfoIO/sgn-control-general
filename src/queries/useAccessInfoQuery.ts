import { useQuery } from "@tanstack/react-query";
import { fetchAccessInfo } from "@/api/getAccessInfo.api";

export const useAccessInfoQuery = () => {
  return useQuery({
    queryKey: ["access"],
    queryFn: fetchAccessInfo,
    staleTime: 1000 * 60 * 120,
  });
};
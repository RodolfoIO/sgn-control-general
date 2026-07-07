import { getPages } from "@/api/auth/pages.api";
import { useQuery } from "@tanstack/react-query";

export const usePagesQuery = () => {
  return useQuery({
    queryKey: ["pages"],
    queryFn: () => getPages(),
    staleTime: 1000 * 60 * 60,
    retry: false,
  });
}
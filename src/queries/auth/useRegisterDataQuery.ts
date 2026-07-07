import { useQuery } from "@tanstack/react-query";
import { fetchRegisterData } from "@/api/auth/registerData.api";

export const useRegisterDataQuery = () => {
  return useQuery({
    queryKey: ["register-data"],
    queryFn: fetchRegisterData,
    staleTime: 1000 * 60 * 3600,
    retry: false,
  });
};
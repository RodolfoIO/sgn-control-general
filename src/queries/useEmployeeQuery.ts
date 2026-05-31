import { useQuery } from "@tanstack/react-query";
import { getEmployees } from "@/api/employee.api";

export const useEmployeeQuery = () => {
  return useQuery({
    queryKey: ["employees"],
    queryFn: getEmployees,
    staleTime: 1000 * 60 * 3600,
  });
};
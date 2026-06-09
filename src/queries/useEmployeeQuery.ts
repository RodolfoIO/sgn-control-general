import { useQuery } from "@tanstack/react-query";
import { getEmployees } from "@/api/employee.api";

export const useEmployeeQuery = (id?: string) => {
  return useQuery({
    queryKey: ["employees", id],
    queryFn: () => getEmployees(id),
    staleTime: 1000 * 60 * 3600,
  });
};
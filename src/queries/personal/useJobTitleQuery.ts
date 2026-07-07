import { useQuery } from "@tanstack/react-query";
import { fetchJobTitle } from "@/api/personal/jobTitle.api";

export const useJobTitleQuery = () => {
  return useQuery({
    queryKey: ["job-titles"],
    queryFn: fetchJobTitle,
    staleTime: 1000 * 60 * 3600,
  });
};
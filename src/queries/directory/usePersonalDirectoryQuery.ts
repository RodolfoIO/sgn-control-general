import { getPersonalDirectory } from "@/api/directory/personalDirectory.api";
import { useQuery } from "@tanstack/react-query";

export const usePersonalDirectoryQuery = () =>
  useQuery({
    queryKey: ["personal-directory"],
    queryFn: getPersonalDirectory,
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

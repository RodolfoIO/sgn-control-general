import { useAccessInfoQuery } from "@/queries/useAccessInfoQuery";

export const useAccessInfo = () => {
    const { data = [], isLoading } = useAccessInfoQuery();
  
    return {
      accessData: data,
      loading: isLoading,
    };
  };
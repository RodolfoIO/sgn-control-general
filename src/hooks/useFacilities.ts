import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";

export const useFacilities = () => {
    const { data = [], isLoading, isError } = useFacilitiesQuery();
  
    return {
      facilitiesData: data,
      isLoading,
      isError,
    };
  };

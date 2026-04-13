import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";

export const useFacilities = () => {
    const { data = [], isLoading } = useFacilitiesQuery();
  
    return {
      facilitiesData: data,
      loading: isLoading,
    };
  };
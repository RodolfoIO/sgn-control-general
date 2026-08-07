import { useQuery } from "@tanstack/react-query";
import { fetchManualActivities } from "@/api/manualAtivities.api";
import { getMejorasActivities } from "@/api/mejoras.api";
import { mejorasMapper } from "@/mappers/mejoras.mapper";

export const useManualActivitiesQuery = () => {
  return useQuery({
    queryKey: ["manual-activities"],
    queryFn: fetchManualActivities,
    staleTime: Infinity,
  });
};

export const useMejorasActivitiesQuery =()=>{
  return useQuery({
    queryKey: ["mejoras-activities"],
    queryFn: getMejorasActivities,
    select: (data) => mejorasMapper(data),
    staleTime: Infinity,
  })
}
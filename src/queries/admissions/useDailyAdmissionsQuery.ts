import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createDailyAdmission,
  deleteDailyAdmission,
  fetchAdmissionsFacilities,
  fetchDailyAdmissions,
  fetchYearlyAdmissionsForFacilities,
  updateDailyAdmission,
} from "@/api/admissions.api";
import type { DailyAdmissionInput } from "@/interfaces/admissions/dailyAdmission.interface";
import type { AdmissionsFacility } from "@/interfaces/admissions/dailyAdmission.interface";

export const useAdmissionsFacilitiesQuery = () =>
  useQuery({ queryKey: ["daily-admissions", "facilities"], queryFn: fetchAdmissionsFacilities });

export const useDailyAdmissionsQuery = (facilityId: string, month: string) =>
  useQuery({
    queryKey: ["daily-admissions", facilityId, month],
    queryFn: () => fetchDailyAdmissions(facilityId, month),
    enabled: Boolean(facilityId && month),
  });

export const useAdmissionsYearOverviewQuery = (facilities: AdmissionsFacility[], year: number) =>
  useQuery({
    queryKey: ["daily-admissions", "year-overview", year, facilities.map(({ id }) => id)],
    queryFn: () => fetchYearlyAdmissionsForFacilities(facilities, year),
    enabled: facilities.length > 0 && Boolean(year),
  });

export const useCreateDailyAdmissionMutation = (facilityId: string, month: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DailyAdmissionInput) => createDailyAdmission(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["daily-admissions", facilityId, month] }),
  });
};

export const useUpdateDailyAdmissionMutation = (facilityId: string, month: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: Pick<DailyAdmissionInput, "hombres" | "mujeres"> }) =>
      updateDailyAdmission(id, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["daily-admissions", facilityId, month] }),
  });
};

export const useDeleteDailyAdmissionMutation = (facilityId: string, month: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDailyAdmission,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["daily-admissions", facilityId, month] }),
  });
};

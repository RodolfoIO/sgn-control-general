import { useMemo } from "react";
import { useAuthStore } from "@/store/auth.store";
import { useActiveFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useViaticos } from "@/hooks/useViaticos";
import { textToCompare } from "@/lib/handleString";

export const useNewReport = (selectedYear: number) => {
  const user = useAuthStore((state) => state.user);

  const { viaticosData, isLoading: isLoadingViaticos, years } = useViaticos();
  const { data: facilitiesData = [], isLoading: isLoadingFacilities } = useActiveFacilitiesQuery();

  const isLoading = isLoadingFacilities || isLoadingViaticos;

  const filteredViaticos = useMemo(() => {
    if (!user) return [];

    return viaticosData
      .filter((v) => v.estado_general !== "Anulado")
      .filter((v) => v.anio === selectedYear)
      .filter(
        (v) =>
          textToCompare(v.solicitante) ===
          textToCompare(`${user.apellidos} ${user.nombres}`),
      );
  }, [selectedYear, user, viaticosData]);

  const filteredFacilities = useMemo(() => {
    if (!user) return [];

    const ownFacilities = facilitiesData.filter(
      (f) => f.director_colaborador_id === user.colaborador_id,
    );

    const availableFacilities = ownFacilities.length ? ownFacilities : facilitiesData;

    return [...new Map(
      availableFacilities.map((facility) => [facility.id, facility]),
    ).values()];
  }, [facilitiesData, user]);

  const departments = useMemo(
    () =>
      [...new Set(facilitiesData.map((facility) => facility.departamento))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [facilitiesData],
  );

  return {
    filteredViaticos,
    filteredFacilities,
    departments,
    isLoading,
    years,
  };
};

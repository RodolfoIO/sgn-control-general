import { useMemo } from "react";
import { useAuthStore } from "@/store/auth.store";
import { useFacilities } from "@/hooks/useFacilities";
import { useViaticos } from "@/hooks/useViaticos";
import { textToCompare } from "@/lib/handleString";

export const useNewReport = (selectedYear: number) => {
  const user = useAuthStore((state) => state.user);

  const { viaticosData, isLoading: isLoadingViaticos, years } = useViaticos();
  const { facilitiesData, isLoading: isLoadingFacilities } = useFacilities();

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

    return ownFacilities.length ? ownFacilities : facilitiesData;
  }, [facilitiesData, user]);

  return {
    filteredViaticos,
    filteredFacilities,
    isLoading,
    years,
  };
};
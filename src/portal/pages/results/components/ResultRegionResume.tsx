import { useEffect, useMemo, useState } from "react";

import { LoaderModal } from "@/components/loader";

import type { ActivityData } from "@/interfaces/manualActivities.interface";
import {
  useManualActivitiesQuery,
  useMejorasActivitiesQuery,
} from "@/queries/useManualActivitiesQuery";

import { Link } from "react-router";
import FourMonthSelector from "@/components/FourMonthSelector";
import { Button } from "@/components/ui/button";
import CustomHeader from "@/components/CustomHeader";
import EvidenciaResultsCard from "./EvidenciaResultsCard";
import { mesesOrden, useResults } from "@/hooks/useResults";
import YearSelector from "@/components/YearSelector";
import CustomSelector from "@/components/CustomSelector";

export function ResultRegionResume() {
  const { data, isLoading } = useManualActivitiesQuery();
  const { isLoading: isMejorasLoading } = useMejorasActivitiesQuery();

  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear(),
  );

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );

  const {
    resultByRegion,
    regiones,
  } = useResults({
    year: selectedYear,
    cuatrimestre: selectedCuatrimestre,
  });

  const [selectedRegion, setSelectedRegion] = useState("");

  /**
   * Seleccionar automáticamente la primera región
   * cuando regiones ya esté disponible.
   */
  useEffect(() => {
    if (regiones.length > 0 && !selectedRegion) {
      setSelectedRegion(regiones[0]);
    }
  }, [regiones, selectedRegion]);

  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i,
  );

  /**
   * Todas las actividades correspondientes
   * a la región seleccionada.
   */
  const cardInfo: ActivityData[] = useMemo(() => {
    return (
      data?.data.filter(
        (item) =>
          item.region?.toLowerCase() === selectedRegion.toLowerCase(),
      ) ?? []
    );
  }, [data, selectedRegion]);

  /**
   * Resultado general de la región seleccionada.
   */
  const regionResult = useMemo(() => {
    return resultByRegion.find(
      (item) =>
        item.region.toLowerCase() === selectedRegion.toLowerCase(),
    );
  }, [resultByRegion, selectedRegion]);

  /**
   * Actividades únicamente del cuatrimestre seleccionado.
   */
  const filteredActivities = useMemo(() => {
    return cardInfo.filter(
      (item) => item.cuatrimestre === selectedCuatrimestre,
    );
  }, [cardInfo, selectedCuatrimestre]);

  /**
   * Agrupar actividades por mes.
   */
  const monthlyActivities = useMemo(() => {
    const grouped = filteredActivities.reduce(
      (acc, item) => {
        const mes = item.mes || "Sin Mes";

        const existingMonth = acc.find(
          (month) => month.mes === mes,
        );

        if (existingMonth) {
          existingMonth.programadas += 1;

          if (item.estado === "Finalizado") {
            existingMonth.finalizadas += 1;
          }
        } else {
          acc.push({
            mes,
            programadas: 1,
            finalizadas:
              item.estado === "Finalizado" ? 1 : 0,
          });
        }

        return acc;
      },
      [] as {
        mes: string;
        programadas: number;
        finalizadas: number;
      }[],
    );

    return grouped.sort(
      (a, b) =>
        mesesOrden.map(m=>m.toLowerCase()).indexOf(a.mes.toLowerCase()) -
        mesesOrden.map(m=>m.toLowerCase()).indexOf(b.mes.toLowerCase()),
    );
  }, [filteredActivities]);

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto">
        <CustomHeader
          title={`Presentación de resultados ${selectedYear}`}
          description="Cumplimiento de actividades programadas, avances y resultados del manual de mantenimiento funcional."
        />

        <CustomSelector
          values={regiones}
          selectedItem={selectedRegion}
          setItem={setSelectedRegion}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center mb-2">
          <div className="col-span-1">
            <YearSelector
              selectedYear={selectedYear}
              setYear={setSelectedYear}
              years={years}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <FourMonthSelector
              selectedCuatrimestre={selectedCuatrimestre}
              setSelectedCuatrimestre={setSelectedCuatrimestre}
            />
          </div>
        </div>

        {/* Una sola card para la región seleccionada */}
        {selectedRegion && (
          <div className="mb-6">
            <EvidenciaResultsCard
              title={`Dirección Regional ${selectedRegion}`}
              region={selectedRegion}
              monthlyActivities={monthlyActivities}
              yearlyActivities={cardInfo}
              cuatrimestre={selectedCuatrimestre}
              mejoras={regionResult?.mejorasActivities.total}
              ticket={regionResult?.tickets}
            />

            <Link
              to={`/home/resultados/${selectedRegion.toLowerCase()}`}
            >
              <Button variant="outline">
                Ver más detalles
              </Button>
            </Link>
          </div>
        )}
      </div>

      <LoaderModal
        open={isLoading || isMejorasLoading}
      />
    </div>
  );
}
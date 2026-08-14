import { useState } from "react";

import EvidenciaMantenimientoCard from "@/portal/pages/manuals/components/EvidenciaMantenimientoCard";
import { LoaderModal } from "@/components/loader";

import type { ActivityData } from "@/interfaces/manualActivities.interface";
import {
  useManualActivitiesQuery,
  useMejorasActivitiesQuery,
} from "@/queries/useManualActivitiesQuery";

import { Link } from "react-router";
import FourMonthSelector from "../../../../components/FourMonthSelector";
import { Button } from "@/components/ui/button";
import CustomHeader from "@/components/CustomHeader";
import { useResults } from "@/hooks/useResults";
import YearSelector from "@/components/YearSelector";

export function RegionResume() {
  const { data, isLoading } = useManualActivitiesQuery();
  const { isLoading: isMejorasLoading } = useMejorasActivitiesQuery();

  const cardInfo: ActivityData[] = data?.data || [];

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );
  const {resultByRegion} = useResults({
    year: selectedYear,
    cuatrimestre: selectedCuatrimestre,
  });
  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i,
  );
  const groupedByRegion = {
    Metropolitana: cardInfo.filter((item) => item.region === "Metropolitana"),
    Central: cardInfo.filter((item) => item.region === "Central"),
    Norte: cardInfo.filter((item) => item.region === "Norte"),
    Oriente: cardInfo.filter((item) => item.region === "Oriente"),
    Occidente: cardInfo.filter((item) => item.region === "Occidente"),
    Suroccidente: cardInfo.filter((item) => item.region === "Suroccidente"),
  };

  const order = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];

  return (
    <div className="min-h-screen p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <CustomHeader
          title="Presentación de resultados 2026"
          description="Cumplimiento de actividades programadas, avances y resultados del manual de mantenimiento funcional."
        />

        {/* Selector */}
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
        {/* Cards */}
        {Object.entries(groupedByRegion).map(([region, activities], index) => {
          // Filtrar por cuatrimestre
          const filteredActivities = activities.filter(
            (item) => item.cuatrimestre === selectedCuatrimestre,
          );

          // Agrupar por mes
          const monthlyActivities = filteredActivities.reduce(
            (acc, item) => {
              const mes = item.mes || "Sin Mes";

              const existingMonth = acc.find((m) => m.mes === mes);

              if (existingMonth) {
                existingMonth.programadas += 1;

                if (item.estado === "Finalizado") {
                  existingMonth.finalizadas += 1;
                }
              } else {
                acc.push({
                  mes,
                  programadas: 1,
                  finalizadas: item.estado === "Finalizado" ? 1 : 0,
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

          monthlyActivities.sort(
            (a, b) =>
              order.indexOf(a.mes.toLowerCase()) -
              order.indexOf(b.mes.toLowerCase()),
          );

          return (
            <div key={index} className="mb-6">
              <EvidenciaMantenimientoCard
                key={region}
                title={`Dirección Regional ${region}`}
                region={region}
                monthlyActivities={monthlyActivities}
                yearlyActivities={activities}
                cuatrimestre={selectedCuatrimestre}
              />
              <Link to={`/home/manuales/${region}`}>
                <Button variant={"outline"}>Ver más detalles</Button>
              </Link>
            </div>
          );
        })}
      </div>

      <LoaderModal open={isLoading || isMejorasLoading} />
    </div>
  );
}

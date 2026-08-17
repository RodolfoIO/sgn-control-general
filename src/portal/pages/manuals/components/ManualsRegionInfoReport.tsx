import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { useManualActivitiesQuery } from "@/queries/useManualActivitiesQuery";
import { Link, useParams } from "react-router";
import EvidenciaMantenimientoCard from "../components/EvidenciaMantenimientoCard";
import { removeAccents } from "@/lib/handleString";
import FourMonthSelector from "../../../../components/FourMonthSelector";
import { useState } from "react";
import { LoaderModal } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const ManualsRegionInfoReport = () => {
  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );
  const region = useParams().region;
  const { data, isLoading } = useManualActivitiesQuery();
  const cardInfo: ActivityData[] =
    data?.data
      .filter((item: ActivityData) => item.region === region)
      .filter(
        (item: ActivityData) => item.cuatrimestre === selectedCuatrimestre,
      ) || [];
      const allRegionActivities =
      data?.data.filter(
        (item: ActivityData) => item.region === region,
      ) || [];
      const yearlyGroupedByFacility = allRegionActivities.reduce(
        (acc: Record<string, ActivityData[]>, item) => {
          if (!acc[item.instalacion_normalizada]) {
            acc[item.instalacion_normalizada] = [];
          }
      
          acc[item.instalacion_normalizada].push(item);
      
          return acc;
        },
        {},
      );
  const groupedByFacility = cardInfo.reduce(
    (acc: Record<string, ActivityData[]>, item) => {
      if (!acc[item.instalacion_normalizada]) {
        acc[item.instalacion_normalizada] = [];
      }
      acc[item.instalacion_normalizada].push(item);
      return acc;
    },
    {},
  );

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
        <header className="flex items-start justify-between mb-6">
          <div className="flex gap-4">
            <div className="w-1.5 bg-[#1e3a5f] self-stretch rounded-full" />

            <div>
              <h1 className="text-[#1e3a5f] text-xl md:text-2xl font-semibold mb-2">
                Instalaciones deportivas de la Direccion Regional {region} 2026
              </h1>

              <p className="text-[#1e3a5f] text-base md:text-lg font-medium max-w-2xl">
                Cumplimiento de actividades programadas, avances y resultados
                del manual de mantenimiento funcional.
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <img src="/LOGO-CDAG.png" alt="CDAG Logo" className="h-25" />
          </div>
        </header>
        <FourMonthSelector
          selectedCuatrimestre={selectedCuatrimestre}
          setSelectedCuatrimestre={setSelectedCuatrimestre}
        />
        <Link to="/home/manuales/reportes">
          <Button>
            <ArrowLeft
             />
            Volver a resumen por regiones
          </Button>
        </Link>
        {Object.entries(groupedByFacility).map(
          ([facility, activities], index) => {
            // Agrupar por mes
            const monthlyActivities = activities.reduce(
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
              (a, b) => order.indexOf(a.mes.toLowerCase()) - order.indexOf(b.mes.toLowerCase()),
            );

            return (
              <div key={index} className="mb-6">
                <EvidenciaMantenimientoCard
                  key={facility}
                  title={facility}
                  region={facility}
                  monthlyActivities={monthlyActivities}
                  yearlyActivities={yearlyGroupedByFacility[facility] ?? []}
                  cuatrimestre={selectedCuatrimestre}
                />
                <Link
                  to={`/home/manuales/instalacion/${removeAccents(facility.toLowerCase().replace(/\s+/g, "-"))}`}
                >
                  <Button variant={"outline"}>

                  Ver más detalles
                  </Button>
                </Link>
              </div>
            );
          },
        )}
        <Link to="/home/manuales/reportes">
          <Button>
            <ArrowLeft
             />
            Volver a resumen por regiones
          </Button>
        </Link>
      </div>
      <LoaderModal open={isLoading} />
    </div>
  );
};

export default ManualsRegionInfoReport;

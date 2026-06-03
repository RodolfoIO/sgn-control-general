import { useState } from "react";

import EvidenciaMantenimientoCard from "@/portal/pages/manuals/components/EvidenciaMantenimientoCard";
import { LoaderModal } from "@/components/loader";

import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { useManualActivitiesQuery } from "@/queries/useManualActivitiesQuery";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "react-router";

export function RegionResume() {
  const { data, isLoading } = useManualActivitiesQuery();

  const cardInfo: ActivityData[] = data?.data || [];

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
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
        <header className="flex items-start justify-between mb-6">
          <div className="flex gap-4">
            <div className="w-1.5 bg-[#1e3a5f] self-stretch rounded-full" />

            <div>
              <h1 className="text-[#1e3a5f] text-xl md:text-2xl font-semibold mb-2">
                Presentación de resultados 2026
              </h1>

              <p className="text-[#1e3a5f] text-base md:text-lg font-medium max-w-2xl">
                Cumplimiento de actividades programadas, avances y resultados.
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <img src="/LOGO-CDAG.png" alt="CDAG Logo" className="h-25" />
          </div>
        </header>

        {/* Selector */}
        <div className="text-lg font-semibold mb-6">
          <Tabs
            value={selectedCuatrimestre}
            onValueChange={setSelectedCuatrimestre}
          >
            <TabsList>
              <TabsTrigger value="Primer cuatrimestre">
                Primer cuatrimestre
              </TabsTrigger>

              <TabsTrigger value="Segundo cuatrimestre">
                Segundo cuatrimestre
              </TabsTrigger>

              <TabsTrigger value="Tercer cuatrimestre">
                Tercer cuatrimestre
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
          {/* Cards */}
          {Object.entries(groupedByRegion).map(
            ([region, activities], index) => {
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
                (a, b) => order.indexOf(a.mes) - order.indexOf(b.mes),
              );

              return (
                <div key={index} className="mb-6">
                  <EvidenciaMantenimientoCard
                    key={region}
                    title={`Dirección Regional ${region}`}
                    region={region}
                    monthlyActivities={monthlyActivities}
                    cuatrimestre={selectedCuatrimestre}
                  />
                  <Link to={`/home/manuales/${region}`}>Ver más detalles</Link>
                </div>
              );
            },
          )}
        </div>

      <LoaderModal open={isLoading} />
    </div>
  );
}

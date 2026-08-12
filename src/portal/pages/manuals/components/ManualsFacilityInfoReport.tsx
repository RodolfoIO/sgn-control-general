import { useState } from "react";

import { Link, useParams } from "react-router";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";

import FourMonthSelector from "../../../../components/FourMonthSelector";

import {
  useManualActivitiesQuery,
  useMejorasActivitiesQuery,
} from "@/queries/useManualActivitiesQuery";
import { ActivityDetails } from "../components/ActivityDetail";
import { removeAccents } from "@/lib/handleString";

import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { LoaderModal } from "@/components/loader";
import { Button } from "@/components/ui/button";
import type { MejorasInterface } from "@/interfaces/mejoras.interface";
import { MejorasActivityDetails } from "./MejorasActivityDetail";
import { useFacilities } from "@/hooks/useFacilities";

const ManualsFacilityInfoReport = () => {
  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );

  const instalacion = useParams().instalacion;
  const { data, isLoading } = useManualActivitiesQuery();
  const { data: mejorasData = [], isLoading: isMejorasLoading } =
    useMejorasActivitiesQuery();
  const { facilitiesData } = useFacilities();
  const facility = facilitiesData?.find(
    (f) =>
      removeAccents(f.nombre_instalacion.toLowerCase().replace(/\s+/g, "-")) ===
      instalacion,
  );
  const activities =
    data?.data
      .filter(
        (item: ActivityData) =>
          removeAccents(
            item.instalacion_normalizada.toLowerCase().replace(/\s+/g, "-"),
          ) === instalacion,
      )
      .filter((a) => a.cuatrimestre === selectedCuatrimestre) ?? [];
  const mejorasActivities =
    mejorasData
      .filter(
        (item: MejorasInterface) =>
          removeAccents(
            item.instalacion_deportiva.toLowerCase().replace(/\s+/g, "-"),
          ) === instalacion,
      )
      .filter((a) => a.cuatrimestre === selectedCuatrimestre) ?? [];

  return (
    <div>
      <Link to={`/home/manuales/${activities[0]?.region}`} className="mb-4">
        <Button>
          <ArrowLeft />
          Volver a detalle region
        </Button>
      </Link>
      <div className="min-h-screen text-(--on-surface)">
        {/* Content Body */}
        <div className="p-4 md:p-8 max-w-360 mx-auto w-full">
          <section className="mb-8">
            <div className="flex flex-col justify-between gap-4">
                <h3 className="text-2xl md:text-3xl font-bold text-(--on-surface) tracking-tight capitalize">
                  {facility?.nombre_instalacion ?? "Sin informacion"}
                </h3>
                {facility?.url_imagen && (
                  <img
                    src={facility?.url_imagen}
                    alt={`Imagen de ${facility?.nombre_instalacion}`}
                    className="block w-full h-80 md:h-100 lg:h-120 object-cover rounded-lg mt-4"
                  />
                )}
                <div className="flex items-center gap-4 mt-2 text-(--on-surface-variant)">
                  <div className="flex items-center gap-1">
                    <MapPin className="w-5 h-5" />
                    <span className="text-sm">
                      {facility?.municipio ?? "Sin informacion"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-5 h-5" />
                    <span className="text-sm">{selectedCuatrimestre}</span>
                  </div>
                </div>
            </div>
          </section>

          <FourMonthSelector
            selectedCuatrimestre={selectedCuatrimestre}
            setSelectedCuatrimestre={setSelectedCuatrimestre}
          />
          <div className="space-y-12">
            {activities.length > 0 ? (
              activities
                .filter((a) => a.mostrar === "VERDADERO")
                .map((activity: ActivityData) => (
                  <ActivityDetails key={activity.id} activity={activity} />
                ))
            ) : (
              <div>Sin informacion</div>
            )}
          </div>
          <div className="space-y-12">
            {mejorasActivities.length > 0 && (
              <header className="flex items-start justify-between my-12">
              <div className="flex gap-4">
                <div className="w-1.5 bg-[#1e3a5f] self-stretch rounded-full" />
    
                <div>
                  <h1 className="text-[#1e3a5f] text-xl md:text-2xl font-semibold mb-2">
                    Actividades de mejora {facility?.nombre_instalacion}
                  </h1>
    
                  <p className="text-[#1e3a5f] text-base md:text-lg font-medium max-w-2xl">
                    Detalle de mejoras realizadas en la instalación deportiva durante el {selectedCuatrimestre.toLowerCase()} 2026.
                  </p>
                </div>
              </div>
    
              <div className="hidden md:flex items-center gap-3">
                <img src="/LOGO-CDAG.png" alt="CDAG Logo" className="h-25" />
              </div>
            </header>
            )}
            {mejorasActivities.length > 0 &&
              mejorasActivities.map((activity: MejorasInterface) => (
                <MejorasActivityDetails key={activity.id} activity={activity} />
              ))}
          </div>
        </div>
      </div>
      <LoaderModal open={isLoading || isMejorasLoading} />
    </div>
  );
};

export default ManualsFacilityInfoReport;

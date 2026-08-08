import { useState } from "react";

import { Link, useParams } from "react-router";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";

import FourMonthSelector from "../components/FourMonthSelector";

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
  console.log(facility);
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
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h3 className="text-2xl md:text-3xl font-bold text-(--on-surface) tracking-tight capitalize">
                  {facility?.nombre_instalacion ?? "Sin informacion"}
                </h3>
                {facility?.url_imagen && (
                  <img
                    src={facility?.url_imagen}
                    alt="Imagen de la instalación"
                    className="w-full h-auto mt-4 rounded-lg"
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
              <h1 className="text-2xl md:text-3xl font-bold text-(--on-surface) tracking-tight mt-8">
                Mejoras realizadas en {facility?.nombre_instalacion ?? "la instalación deportiva"} durante el{" "}
                {selectedCuatrimestre.toLowerCase()}:
              </h1>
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

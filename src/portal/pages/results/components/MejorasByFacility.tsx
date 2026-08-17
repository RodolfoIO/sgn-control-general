import CustomHeader from "@/components/CustomHeader";
import FourMonthSelector from "@/components/FourMonthSelector";
import YearSelector from "@/components/YearSelector";
import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { useFacilities } from "@/hooks/useFacilities";
import { removeAccents } from "@/lib/handleString";
import { useMejorasActivitiesQuery } from "@/queries/useManualActivitiesQuery";
import { useState } from "react";
import { useParams } from "react-router";
import { MejorasActivityDetails } from "./MejorasActivityDetail";

const MejorasByFacility = () => {
  const instalacion = useParams().instalacion;
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState("Primer cuatrimestre");
  const { facilitiesData } = useFacilities();
  const { data } = useMejorasActivitiesQuery();
  const facility = facilitiesData.find(f => normalizarTexto(removeAccents(f.nombre_instalacion)).toLowerCase().replaceAll(" ", "-") === instalacion)
  const mejorasFacility = data?.filter(r => r.instalacion_id === facility?.id && r.cuatrimestre === selectedCuatrimestre)
  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i,
  );
  return (
    <>
      <CustomHeader title={`Actividades de mejora ${facility?.nombre_instalacion}`} description="Detalle de mejoras realizadas en la instalación deportiva durante el año 2026." />
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-1">

          <YearSelector years={years} selectedYear={selectedYear} setYear={setSelectedYear} />
        </div>
        <div className="col-span-2">

          <FourMonthSelector selectedCuatrimestre={selectedCuatrimestre} setSelectedCuatrimestre={setSelectedCuatrimestre} />
        </div>
      </div>
      {
        mejorasFacility?.map(m => (
          <div className="mb-6">

            <MejorasActivityDetails activity={m} key={m.id} />
          </div>
        ))
      }
    </>
  );
};

export default MejorasByFacility;

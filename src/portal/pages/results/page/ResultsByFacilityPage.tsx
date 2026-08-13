import CustomHeader from "@/components/CustomHeader";
import { useResults } from "@/hooks/useResults";
import FourMonthSelector from "@/components/FourMonthSelector";
import { useState } from "react";
import YearSelector from "@/components/YearSelector";
import { useParams } from "react-router";
import CustomCard from "../components/CustomCard";

const ResultsByFacilityPage = () => {
  const region = useParams().region;

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i,
  );
  const { regionFacilities, resultByFacility } = useResults({
    year: selectedYear,
    cuatrimestre: selectedCuatrimestre,
    region: region,
  });
  return (
    <>
      <CustomHeader
        title={`Presentación de resultados ${selectedYear}`}
        description="Informe de cumplimiento de actividades programadas, avances y mejoras en las instalaciones deportivas."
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
      {region && (
        regionFacilities.map((f)=>(
          <CustomCard
            key={f}
            title={f}
            regionData={resultByFacility.find((r) => r.instalacion.nombre_instalacion.toLowerCase() === f.toLowerCase())}
          />
        ))
      )}
    </>
  );
};

export default ResultsByFacilityPage;

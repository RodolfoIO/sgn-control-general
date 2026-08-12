import CustomHeader from "@/components/CustomHeader";
import CustomCard from "../components/CustomCard";
import { useResults } from "@/hooks/useResults";
import FourMonthSelector from "@/components/FourMonthSelector";
import { useState } from "react";
import YearSelector from "@/components/YearSelector";

const ResultsPage = () => {
  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState("Primer cuatrimestre");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);
  const { regiones, resultByRegion } = useResults({ year: selectedYear, cuatrimestre: selectedCuatrimestre });
  return (
    <>
      <CustomHeader
        title={`Presentación de resultados ${selectedYear}`}
        description="Informe de cumplimiento de actividades programadas, avances y mejoras en las instalaciones deportivas."
        />
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-2">
    
      <YearSelector
        selectedYear={selectedYear}
        setYear={setSelectedYear}
        years={years}
      />
      <FourMonthSelector
        selectedCuatrimestre={selectedCuatrimestre}
        setSelectedCuatrimestre={setSelectedCuatrimestre}
      />
        </div>
      {regiones.map((region) => (
        <CustomCard key={region} region={region} regionData={resultByRegion.find((r) => r.region === region)} />
      ))}
    </>
  );
};

export default ResultsPage;

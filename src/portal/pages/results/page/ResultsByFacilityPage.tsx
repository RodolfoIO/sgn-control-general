import CustomHeader from "@/components/CustomHeader";
import { useResults } from "@/hooks/useResults";
import FourMonthSelector from "@/components/FourMonthSelector";
import { useEffect, useMemo, useState } from "react";
import YearSelector from "@/components/YearSelector";
import { useParams } from "react-router";
import CustomCard from "../components/CustomCard";
import CustomSelector from "@/components/CustomSelector";

const ResultsByFacilityPage = () => {
  const { region } = useParams();

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState(
    "Primer cuatrimestre",
  );

  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear(),
  );

  const [selectedFacility, setSelectedFacility] = useState("");

  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i,
  );

  const { 
    regionFacilities, 
    resultByFacility,
    isManualActivitiesLoading,
    isMejorasActivitiesLoading,
    isTicketsLoading,
    isIngresosDataLoading,
    isFacilitiesLoading,
  } = useResults({
    year: selectedYear,
    cuatrimestre: selectedCuatrimestre,
    region,
  });

  const loadings = {
    isManualActivitiesLoading,
isMejorasActivitiesLoading,
isTicketsLoading,
isIngresosDataLoading,
isFacilitiesLoading,
  }

  /**
   * Selecciona automáticamente la primera instalación
   * cuando regionFacilities ya tenga datos.
   */
  useEffect(() => {
    if (regionFacilities.length > 0 && !selectedFacility) {
      setSelectedFacility(regionFacilities[0]);
    }
  }, [regionFacilities, selectedFacility]);

  /**
   * Busca los resultados de la instalación seleccionada.
   */
  const selectedFacilityResult = useMemo(() => {
    return resultByFacility.find(
      (item) =>
        item.instalacion.nombre_instalacion.toLowerCase() ===
        selectedFacility.toLowerCase(),
    );
  }, [resultByFacility, selectedFacility]);

  return (
    <>
      <CustomHeader
        title={`Presentación de resultados ${selectedYear}`}
        description="Informe de cumplimiento de actividades programadas, avances y mejoras en las instalaciones deportivas."
      />

      <CustomSelector
        values={regionFacilities}
        selectedItem={selectedFacility}
        setItem={setSelectedFacility}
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

      {selectedFacility && selectedFacilityResult && (
        <CustomCard
          title={selectedFacility}
          regionData={selectedFacilityResult}
          cuatrimestre={selectedCuatrimestre}
          loadings={loadings}
        />
      )}
    </>
  );
};

export default ResultsByFacilityPage;
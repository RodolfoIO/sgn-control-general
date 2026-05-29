import EvidenciaMantenimientoCard from "@/components/EvidenciaMantenimientoCard"
import { LoaderModal } from "@/components/loader";
import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { useManualActivitiesQuery } from "@/queries/useManualActivitiesQuery";


export function ResumePage() {
  const {data,isLoading} = useManualActivitiesQuery();
  const cardInfo: ActivityData[] = data?.data || [];
    const groupedByRegion = {
        "Metropolitana": cardInfo.filter((item) => item.region === "Metropolitana"),
        "Central": cardInfo.filter((item) => item.region === "Central"),
        "Norte": cardInfo.filter((item) => item.region === "Norte"),
        "Oriente": cardInfo.filter((item) => item.region === "Oriente"),
        "Occidente": cardInfo.filter((item) => item.region === "Occidente"),
        "Suroccidente": cardInfo.filter((item) => item.region === "Suroccidente"),
    }
    
  return (
    <div className="min-h-screen bg-white p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="flex items-start justify-between mb-6">
          <div className="flex gap-4">
            {/* Blue vertical accent bar */}
            <div className="w-1.5 bg-[#1e3a5f] self-stretch rounded-full" />
            <div>
              <h1 className="text-[#1e3a5f] text-xl md:text-2xl font-semibold mb-2">
                Presentacion de resultados primer cuatrimestre 2026
              </h1>
              <p className="text-[#1e3a5f] text-base md:text-lg font-medium max-w-2xl">
                Cumplimiento de actividades programadas, avances y resultados obtenidos en el primer cuatrimestre del año 2026.
              </p>
            </div>
          </div>
          
          {/* Logos section */}
          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-2">
                <img src="/LOGO-CDAG.png" alt="CDAG Logo" className="h-25" />
            </div>
          </div>
        </header>

        {/* Main Content Grid */}
        {
            Object.entries(groupedByRegion).map(([region, activities], index) => {
        
              const monthlyActivities = activities.reduce((acc, item) => {
        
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
        
              }, [] as {
                mes: string;
                programadas: number;
                finalizadas: number;
              }[]);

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
              
              monthlyActivities.sort(
                (a, b) => order.indexOf(a.mes) - order.indexOf(b.mes)
              );

              const primerCuatrimestre = monthlyActivities.filter((item) => item.mes.includes("enero") || item.mes.includes("febrero") || item.mes.includes("marzo") || item.mes.includes("abril"));
        
              return (
                <div key={index} className="mb-6">
                  <EvidenciaMantenimientoCard
                  key={`{index}-card`}
                  region={region}
                  monthlyActivities={primerCuatrimestre}
                />
                </div>
              );
            })
          }
      </div>
      <LoaderModal open={isLoading} />
    </div>
  )
}
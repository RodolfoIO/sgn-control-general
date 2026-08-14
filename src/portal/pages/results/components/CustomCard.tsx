import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

import ChartDataLabels from "chartjs-plugin-datalabels";
import { ResultCarousel } from "./ResultCarousel";
import MiniCard from "./MiniCard";
import { CustomChart } from "@/components/CustomChart";
import { mesesOrden } from "@/hooks/useResults";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels,
);

interface IngresosData {
  cantidad: number;
  mes: string;
}

export interface CustomData {
  total: number;
  done: number;
  inProgress: number;
  images?: string[];
}

export interface RegionData {
  tickets?: CustomData;
  manualActivities?: CustomData;
  mejorasActivities?: CustomData;
  ingresos?: IngresosData[];
  carouselImages?: string[];
}

interface Props {
  title: string;
  regionData?: RegionData;
  cuatrimestre: string;
}

const CustomCard = ({ title, regionData, cuatrimestre }: Props) => {
  const chartData = mesesOrden.map((mes) => {
    const ingreso = regionData?.ingresos?.find(
      (ingreso) => ingreso.mes === mes,
    );

    return {
      mes,
      cantidad: ingreso?.cantidad ?? 0,
    };
  });

  const carouselImages = regionData?.carouselImages ?? [];

  return (
    <div className="w-full min-w-0 mb-6">
      <div className="w-full min-w-0 border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#1e3a5f] text-white px-4 py-3">
          <h2 className="font-semibold text-lg">{title} - {cuatrimestre}</h2>
        </div>

        <div className="p-5 min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 min-w-0">
            <MiniCard
              facility={title}
              redirectPath="/home/manuales/instalacion/"
              title="Actividades manual de mantenimiento"
              data={regionData?.manualActivities}
            />

            <MiniCard
              facility={title}
              redirectPath="/home/resultados/mejoras/"
              title="Actividades de mejora"
              data={regionData?.mejorasActivities}
            />

            <MiniCard
              facility={title}
              redirectPath="/home/resultados/tickets/"
              title="Tickets"
              data={regionData?.tickets}
            />
          </div>

          <div className="flex flex-col lg:flex-row gap-4 mb-6 w-full min-w-0">
            <div className="flex justify-center items-center lg:w-1/3 min-w-0">
              <ResultCarousel images={carouselImages} />
            </div>

            <div className="w-full lg:w-2/3 min-w-0 overflow-hidden">
              {regionData?.ingresos ? (
                <div className="w-full h-70 min-w-0">
                  <CustomChart
                    data={chartData}
                    type="bar"
                    labelKey="mes"
                    valueKey="cantidad"
                    title="Ingresos"
                    formatAsCurrency
                  />
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  No hay información de ingresos disponible.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomCard;

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

import { Bar } from "react-chartjs-2";

import ChartDataLabels from "chartjs-plugin-datalabels";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels
);

interface MonthlyActivity {
  mes: string;
  programadas: number;
  finalizadas: number;
}

interface Props {
  region: string;
  monthlyActivities: MonthlyActivity[];
}

const EvidenciaMantenimientoCard = ({
  region,
  monthlyActivities,
}: Props) => {
  const totalActividades = monthlyActivities.reduce(
    (acc, item) => acc + item.programadas,
    0
  );
  const actividadesFinalizadas = monthlyActivities.reduce(
    (acc, item) => acc + item.finalizadas,
    0
  );
  const cumplimiento = Math.round(
    (actividadesFinalizadas / totalActividades) * 100,
  );
  const avanceAnual = Math.round((cumplimiento * 33.33) / 100);
  monthlyActivities = monthlyActivities.filter((item) => item.mes.includes("febrero") || item.mes.includes("marzo") || item.mes.includes("abril"));
  console.log({region}, {actividadesFinalizadas}, {totalActividades}, {monthlyActivities});
  const chartData = {
    labels: monthlyActivities.map((item) => item.mes),
  
    datasets: [
      {
        label: "Programadas",
        data: monthlyActivities.map((item) => item.programadas),
        backgroundColor: "#1e3a5f",
        borderRadius: 6,
        datalabels: {
          anchor: "end" as const,
          align: "top" as const,
          color: "#1e3a5f",
        
          font: {
            weight: "bold" as const,
          },
        },
      },
  
      {
        label: "Finalizadas",
        data: monthlyActivities.map((item) => item.finalizadas),
        backgroundColor: "#4a9f4a",
        borderRadius: 6,
  
        datalabels: {
          anchor: "end" as const,
          align: "top" as const,
          color: "#4a9f4a",
        
          font: {
            weight: "bold" as const,
          },
        },
      },
    ],
  };
  const chartOptions = {
    responsive: true,
  
    layout: {
      padding: {
        top: 30,
      },
    },
  
    plugins: {
      legend: {
        position: "bottom" as const,
      },
  
      title: {
        display: true,
        text: "Actividades por Mes",
        padding: {
          bottom: 30,
        },
      },
  
      datalabels: {
        formatter: (value: number) => value,
      },
    },
  
    scales: {
      x: {
        grid: {
          display: false,
        },
      },
  
      y: {
        display: false,
  
        grid: {
          display: false,
        },
  
        border: {
          display: false,
        },
      },
    },
  };
  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#1e3a5f] text-white px-4 py-3">
          <h2 className="font-semibold text-lg">
            Direccion Regional {region}{" "}
          </h2>
        </div>
        <div className="p-5 bg-white">
          <p className="text-gray-700 text-sm mb-6">
            <span className="text-[#1e3a5f] font-semibold">Meta:</span> 100% de
            cumplimiento de actividades programadas.
          </p>

          {/* Cumplimiento Primer Cuatrimestre */}
          <div className="mb-6">
            <h3 className="text-[#4a9f4a] font-semibold tracking-wider text-xs uppercase mb-2">
              Cumplimiento Primer Cuatrimestre
            </h3>
            <p className="text-[#1e3a5f] text-5xl font-bold mb-2">
              {" "}
              {cumplimiento}%
            </p>
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4a9f4a] rounded-full"
                style={{ width: `${cumplimiento}%` }}
              />
            </div>
          </div>

          {/* Avance Anual */}
          <div>
            <h3 className="text-[#c41e3a] font-semibold tracking-wider text-xs uppercase mb-2">
              Avance Anual
            </h3>
            <p className="text-[#1e3a5f] text-4xl font-bold mb-2">
              {avanceAnual}%
            </p>
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#ffeb3b] rounded-full"
                style={{ width: `${avanceAnual}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Card - Avances */}
      <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#1e3a5f] text-white px-4 py-3 text-center">
          <h2 className="font-semibold tracking-widest text-lg uppercase">
            Avances
          </h2>
        </div>
        <div className="p-5 bg-white">
          <div className="p-5 bg-white">
            <Bar data={chartData} options={chartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default EvidenciaMantenimientoCard;

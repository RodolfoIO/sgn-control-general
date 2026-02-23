import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    RadialLinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    type ChartOptions,
  } from "chart.js";
  
  import ChartDataLabels from "chartjs-plugin-datalabels";
  
  ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    RadialLinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    ChartDataLabels
  );

  import { Radar } from "react-chartjs-2";
import { Card } from "./ui/card";

interface DataItem {
  region: string;
  cantidad: number;
}

interface Props {
  data: DataItem[];
}

export function RadarChart({ data }: Props) {
  const chartData = {
    labels: data.map((item) => item.region),
    datasets: [
      {
        label: "Tickets por región",
        data: data.map((item) => item.cantidad),
        backgroundColor: "rgba(59, 130, 246, 0.2)",
        borderColor: "#3b82f6",
        borderWidth: 2,
        pointBackgroundColor: "#3b82f6",
        pointBorderWidth: 14,
      },
    ],
  };

  const options: ChartOptions<"radar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      datalabels: {
        color: "#000",
        font: {
          weight: "bold",
        },
        formatter: (value: number) => value,
      },
    },
    scales: {
      r: {
        beginAtZero: true,
        ticks: {
          color: "#ffffff", // opcional si usas fondo oscuro
          backdropColor: "transparent", // quita fondo gris
          
          font: {
            size: 14, // 🔥 aumenta aquí (14, 16, 18, 20...)
            weight: "bold",
          },
        },
      },
    },
  };

  return (
    <Card className="mt-4 h-120 p-4 lg:col-span-2">
      <Radar data={chartData} options={options} />
    </Card>
  );
}

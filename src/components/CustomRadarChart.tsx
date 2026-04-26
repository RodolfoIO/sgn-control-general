// components/RadarChart.tsx

import { Radar } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";

interface DataItem {
  nombre: string;
  cantidad: number;
}

interface Props {
  data: DataItem[];
}

export function RadarChart({ data }: Props) {
  const chartData = {
    labels: data.map((item) => item.nombre),
    datasets: [
      {
        label: "Tickets",
        data: data.map((item) => item.cantidad),
        backgroundColor: "rgba(59, 130, 246, 0.2)",
        borderColor: "#3b82f6",
        borderWidth: 2,
        pointBackgroundColor: "#3b82f6",
      },
    ],
  };

  const options: ChartOptions<"radar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
  };

  return <Radar data={chartData} options={options} redraw />;
}
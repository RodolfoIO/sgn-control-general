// chartConfig.ts
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";

import ChartDataLabels from "chartjs-plugin-datalabels";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  ChartDataLabels
);
  
  import { Bar } from "react-chartjs-2";
  import { Card } from "./ui/card";
  interface DataItem {
    departamento: string;
    cantidad: number;
  }
  
  interface Props {
    data: DataItem[];
  }
  
  
  export function BarChart({ data }: Props) {
    const chartData = {
      labels: data.map((item) => item.departamento),
      datasets: [
        {
          label: "Tickets",
          data: data.map((item) => item.cantidad),
          backgroundColor: ["#3b82f6",
            "#10b981",
            "#f59e0b",
            "#ef4444",
            "#8b5cf6",
            "#14b8a6",
            "#ec4899"],
          borderWidth: 1,
        },
      ],
    };
  
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      datalabels: {
        anchor: "end",
        align: "top",
        color: "#ffffff",
        font: {
          weight: "bold",
          color: "#ffffff",
        },
        formatter: (value: number) => value,
      },
    };
  
    return (
      <Card className="mt-4 h-100 p-4 col-span-2">
        <Bar data={chartData} options={options} />
      </Card>
    );
  }
  
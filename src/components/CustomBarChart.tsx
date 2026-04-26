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
          backgroundColor: [
            "#000E24",
            "#002966",
            "#0052CC",
            "#0066FF",
            "#3385FF",
            "#66A3FF",
            "#99C2FF",
            "#CCE0FF",
            "#E5F2FF",
          ],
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
        <Bar data={chartData} options={options} redraw />
    );
  }
  
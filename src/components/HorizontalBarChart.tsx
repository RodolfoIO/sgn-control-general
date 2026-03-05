import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Tooltip,
    Legend,
    type ChartOptions,
  } from "chart.js";
  
  import { Bar } from "react-chartjs-2";
  import { Card } from "./ui/card";
  
  ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);
  
  interface DataItem {
    agente: string;
    cantidad: number;
  }
  
  interface Props {
    data: DataItem[];
  }
  
  export function HorizontalBarChart({ data }: Props) {
    const chartData = {
      labels: data.map((item) => item.agente),
      datasets: [
        {
          label: "Tickets asignados",
          data: data.map((item) => item.cantidad),
          backgroundColor: ["#3b82f6",
            "#10b981",
            "#f59e0b",
            "#ef4444",
            "#8b5cf6",
            "#14b8a6",
            "#ec4899",],
          borderRadius: 6,
        },
      ],
    };
  
    const options: ChartOptions<"bar"> = {
      indexAxis: "y", // 🔥 esto la hace horizontal
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            font: {
              size: 14,
            },
          },
        },
        y: {
          ticks: {
            font: {
              size: 14,
              weight: "bold",
            },
          },
        },
      },
    };
  
    return (
      <Card className="mt-4 h-120 p-4">
        <Bar data={chartData} options={options} />
      </Card>
    );
  }
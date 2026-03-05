import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
  } from "chart.js";
  import { Doughnut } from "react-chartjs-2";
import { Card } from "./ui/card";
  
  ChartJS.register(ArcElement, Tooltip, Legend);
  
  interface DataItem {
      subgerencia: string;
      cantidad: number;
    }
    
    interface Props {
      data: DataItem[];
    }
  
  export function DonutChart({ data }: Props) {
    const chartData = {
      labels: data.map((item) => item.subgerencia),
      datasets: [
        {
          data: data.map((item) => item.cantidad),
          backgroundColor: [
            "#3b82f6",
            "#10b981",
            "#f59e0b",
            "#ef4444",
            "#8b5cf6",
            "#14b8a6",
            "#ec4899",
          ],
          borderWidth: 1,
        },
      ],
    };
  
    const options = {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom" as const,
        },
      },
      datalabels: {
        color: "#ffffff",
        font: {
          weight: "bold",
          size: 20,
          color: "#ffffff",
        },
        formatter: (value: number, context: any) => {
          const data = context.chart.data.datasets[0].data;
          const total = data.reduce((a: number, b: number) => a + b, 0);
          const percentage = ((value / total) * 100).toFixed(1);
          return percentage + "%";
        },
      },
    };
  
    return <>
    <Card className="mt-4 h-100 items-center lg:col-span-1">

    <Doughnut data={chartData} options={options} />
    </Card>
    </>
  }  
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
  } from "chart.js";
  
  import ChartDataLabels from "chartjs-plugin-datalabels";
  import { Doughnut } from "react-chartjs-2";
  
  ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    ChartDataLabels
  );
  
  interface Props {
    done: number;
    pending: number;
  }
  
  export function DemiCircleChart({ done, pending }: Props) {
    const total = done + pending;
    const data = {
      labels: ["Finalizadas", "Pendientes"],
      datasets: [
        {
          data: [done, pending],
          backgroundColor: [
            "#0052CC",
            "#CCE0FF",
          ],
          borderWidth: 1,
          circumference: 180,
          rotation: 270,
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
          datalabels: {
            // Solo mostrar etiqueta de "Finalizadas"
            display: (context: any) => context.dataIndex === 0,
      
            color: "#fff",
            font: {
              weight: "bold" as const,
              size: 16,
            },
      
            formatter: (value: number) =>
              total > 0
                ? `${((value / total) * 100).toFixed(0)}%`
                : "",
          },
        },
      };
  
    return <Doughnut data={data} options={options} />;
  }
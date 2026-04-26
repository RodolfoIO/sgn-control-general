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
        <Bar data={chartData} options={options} redraw />
    );
  }
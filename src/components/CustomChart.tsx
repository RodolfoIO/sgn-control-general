import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  type ChartOptions,
} from "chart.js";

import ChartDataLabels from "chartjs-plugin-datalabels";

import { Bar, Doughnut, Radar } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  ChartDataLabels,
);

type ChartType = "bar" | "horizontalBar" | "doughnut" | "radar";

interface Props {
  data: Record<string, any>[]; // 🔥 data genérica
  type: ChartType;
  labelKey: string; // 🔥 campo para labels
  valueKey: string; // 🔥 campo para valores
  title?: string;
}

export function CustomChart({
  data,
  type,
  labelKey,
  valueKey,
  title = "Datos",
}: Props) {
  // 🔥 Transformación genérica (objeto -> arrays)
  const labels = data.map((item) => item[labelKey]);
  const values = data.map((item) => item[valueKey]);

  const baseColors = [
    "#000E24",
    "#002966",
    "#0052CC",
    "#0066FF",
    "#3385FF",
    "#66A3FF",
    "#99C2FF",
    "#CCE0FF",
    "#E5F2FF",
  ];

  // 🔥 Configuración dinámica
  const getChartData = () => {
    switch (type) {
      case "doughnut":
        return {
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: baseColors,
              borderWidth: 1,
            },
          ],
        };

        case "radar":
            return {
              labels,
              datasets: [
                {
                  label: title,
                  data: values,
                  backgroundColor: baseColors[2],
                  borderColor: baseColors[2],
                  borderWidth: 3,
          
                  pointRadius: 15,
                  pointHoverRadius: 12,
                  pointBackgroundColor: baseColors[2],
                  pointBorderColor: baseColors[0],
                  pointBorderWidth: 2,
                },
              ],
            };

      default:
        return {
          labels,
          datasets: [
            {
              label: title,
              data: values,
              backgroundColor: baseColors,
              borderRadius: 6,
            },
          ],
        };
    }
  };

  const getOptions = (): ChartOptions<any> => {
    switch (type) {
      case "horizontalBar":
        return {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
        };

      case "doughnut":
        return {
          responsive: true,
          plugins: {
            legend: { position: "bottom" },
            datalabels: {
              color: "#fff",
              font: { weight: "bold", size: 16 },
            },
          },
        };

        case "radar":
            return {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                datalabels: {
                  color: "#fff",
                  font: { weight: "bold", size: 14 },
                  formatter: (value: number) => value, // ✅ números en los puntos
                },
              },
              scales: {
                r: {
                  ticks: {
                    display: false, // ❌ QUITA los números del fondo (5,10,15...)
                    },
                },
              },
            };

      default:
        return {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              anchor: "end",
              align: "top",
              color: "black",
              font: { weight: "bold", size: 14 },
              formatter: (value: number) => value,
            },
          },
        };
    }
  };

  const chartData = getChartData();
  const options = getOptions();

  // 🔥 Render dinámico
  switch (type) {
    case "doughnut":
      return <Doughnut data={chartData} options={options} />;

    case "radar":
      return <Radar data={chartData} options={options} />;

    case "horizontalBar":
    case "bar":
    default:
      return <Bar data={chartData} options={options} />;
  }
}

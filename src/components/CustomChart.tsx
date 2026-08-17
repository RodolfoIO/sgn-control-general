import { formatCurrency } from "@/helpers/parseCurrency";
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

interface DataLabelConfig {
  anchor?: "start" | "center" | "end";
  align?: "start" | "center" | "end" | "top" | "bottom" | "left" | "right";
  color?: string;
  fontSize?: number;
}

interface Props {
  data: Record<string, any>[];
  type: ChartType;
  labelKey: string;
  valueKey: string;
  title?: string;
  dataLabelConfig?: DataLabelConfig;
  formatAsCurrency?: boolean;
}

type ChartType = "bar" | "horizontalBar" | "doughnut" | "radar";

export function CustomChart({
  data,
  type,
  labelKey,
  valueKey,
  title = "Cantidad",
  dataLabelConfig,
  formatAsCurrency = false,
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

  const defaultDataLabels = {
    bar: {
      anchor: "end",
      align: "top",
      color: "black",
      font: { weight: "bold", size: 14 },
    },
    horizontalBar: {
      anchor: "end",
      align: "right",
      color: "black",
      font: { weight: "bold", size: 14 },
    },
    doughnut: {
      color: "#fff",
      font: { weight: "bold", size: 16 },
    },
    radar: {
      color: "#fff",
      font: { weight: "bold", size: 14 },
    },
  };

  const getDataLabelsConfig = () => {
    const defaults = defaultDataLabels[type];

    return {
      ...defaults,
      ...(dataLabelConfig?.anchor && {
        anchor: dataLabelConfig.anchor,
      }),
      ...(dataLabelConfig?.align && {
        align: dataLabelConfig.align,
      }),
      ...(dataLabelConfig?.color && {
        color: dataLabelConfig.color,
      }),
      ...(dataLabelConfig?.fontSize && {
        font: {
          ...defaults.font,
          size: dataLabelConfig.fontSize,
        },
      }),
      formatter: (value: number) =>
        formatAsCurrency ? formatCurrency(value) : value,
    };
  };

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
            datalabels: {
              ...getDataLabelsConfig(),
              clamp: true,
            },
          },
          layout: {
            padding: {
              right: 150,
            },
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
          layout: {
            padding: {
              top: 25,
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

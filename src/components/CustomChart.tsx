import { formatCurrency } from "@/helpers/parseCurrency";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  type ChartData,
  type ChartOptions,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  RadialLinearScale,
  Tooltip,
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

interface Props<T extends Record<string, unknown>> {
  data: T[];
  type: ChartType;
  labelKey: Extract<keyof T, string>;
  valueKey: Extract<keyof T, string>;
  title?: string;
  dataLabelConfig?: DataLabelConfig;
  formatAsCurrency?: boolean;
  tooltipValueKey?: Extract<keyof T, string>;
  tooltipTitle?: string;
  tooltipFormatAsCurrency?: boolean;
  colors?: string[];
  hideXAxisLabels?: boolean;
  hideGrid?: boolean;
}

type ChartType = "bar" | "horizontalBar" | "doughnut" | "radar";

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

export function CustomChart<T extends Record<string, unknown>>({
  data,
  type,
  labelKey,
  valueKey,
  title = "Cantidad",
  dataLabelConfig,
  formatAsCurrency = false,
  tooltipValueKey = valueKey,
  tooltipTitle = title,
  tooltipFormatAsCurrency = formatAsCurrency,
  colors,
  hideXAxisLabels = false,
  hideGrid = false,
}: Props<T>) {
  const labels = data.map((item) => String(item[labelKey]));
  const values = data.map((item) => Number(item[valueKey]));
  const tooltipValues = data.map((item) => Number(item[tooltipValueKey]));
  const chartColors = values.map(
    (_, index) => colors?.[index] ?? baseColors[index % baseColors.length],
  );

  const formatValue = (value: number) =>
    formatAsCurrency ? formatCurrency(value) : value;
  const formatTooltipValue = (value: number) =>
    tooltipFormatAsCurrency ? formatCurrency(value) : value;

  const dataLabels = {
    anchor: dataLabelConfig?.anchor ?? ("end" as const),
    align:
      dataLabelConfig?.align ??
      (type === "bar" ? ("top" as const) : ("right" as const)),
    color: dataLabelConfig?.color ?? "#0f172a",
    font: {
      weight: "bold" as const,
      size: dataLabelConfig?.fontSize ?? 13,
    },
    formatter: formatValue,
  };

  const barData: ChartData<"bar", number[], string> = {
    labels,
    datasets: [
      {
        label: title,
        data: values,
        backgroundColor: chartColors,
        borderRadius: 6,
        borderSkipped: false,
      },
    ],
  };

  const doughnutData: ChartData<"doughnut", number[], string> = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: chartColors,
        borderWidth: 1,
      },
    ],
  };

  const radarData: ChartData<"radar", number[], string> = {
    labels,
    datasets: [
      {
        label: title,
        data: values,
        backgroundColor: chartColors[2] ?? baseColors[2],
        borderColor: chartColors[2] ?? baseColors[2],
        borderWidth: 3,
        pointRadius: 15,
        pointHoverRadius: 12,
        pointBackgroundColor: chartColors[2] ?? baseColors[2],
        pointBorderColor: baseColors[0],
        pointBorderWidth: 2,
      },
    ],
  };

  const horizontalBarOptions: ChartOptions<"bar"> = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${tooltipTitle}: ${formatTooltipValue(
              tooltipValues[context.dataIndex] ?? 0,
            )}`,
        },
      },
      datalabels: {
        ...dataLabels,
        clamp: true,
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { display: !hideXAxisLabels },
        grid: { display: !hideGrid },
        border: { display: !hideGrid },
      },
      y: {
        ticks: {
          autoSkip: false,
          padding: 8,
        },
        grid: { display: !hideGrid },
        border: { display: !hideGrid },
      },
    },
    layout: {
      padding: {
        right: formatAsCurrency ? 112 : 48,
      },
    },
  };

  const verticalBarOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      datalabels: dataLabels,
    },
    scales: {
      x: {
        ticks: { display: !hideXAxisLabels },
        grid: { display: !hideGrid },
        border: { display: !hideGrid },
      },
      y: {
        beginAtZero: true,
        grid: { display: !hideGrid },
        border: { display: !hideGrid },
      },
    },
    layout: {
      padding: { top: 25 },
    },
  };

  const doughnutOptions: ChartOptions<"doughnut"> = {
    responsive: true,
    plugins: {
      legend: { position: "bottom" },
      datalabels: {
        color: "#fff",
        font: { weight: "bold", size: 16 },
      },
    },
  };

  const radarOptions: ChartOptions<"radar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      datalabels: {
        color: "#fff",
        font: { weight: "bold", size: 14 },
        formatter: (value: number) => value,
      },
    },
    scales: {
      r: {
        ticks: { display: false },
      },
    },
  };

  switch (type) {
    case "doughnut":
      return <Doughnut data={doughnutData} options={doughnutOptions} />;
    case "radar":
      return <Radar data={radarData} options={radarOptions} />;
    case "horizontalBar":
      return <Bar data={barData} options={horizontalBarOptions} />;
    case "bar":
    default:
      return <Bar data={barData} options={verticalBarOptions} />;
  }
}

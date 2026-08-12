import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

import { Bar } from "react-chartjs-2";

import ChartDataLabels from "chartjs-plugin-datalabels";
import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { Card, CardContent } from "@/components/ui/card";
import MiniCard from "./MiniCard";
import { ResultCarousel } from "./ResultCarousel";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels,
);

interface MonthlyActivity {
  mes: string;
  programadas: number;
  finalizadas: number;
}

interface Props {
  region: string;
  monthlyActivities?: MonthlyActivity[];
  yearlyActivities?: ActivityData[];
  cuatrimestre?: string;
} 

const CustomCard = ({ region }: Props) => {
  return (
    <div className="gap-6">
      <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#1e3a5f] text-white px-4 py-3">
          <h2 className="font-semibold text-lg">{region}</h2>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-3 gap-4 mb-4">
            <MiniCard title="Actividades manual de mantenimiento" value={0} />
            <MiniCard title="Actividades de mejora" value={0} />
            <MiniCard title="Tickets" value={0} />
          </div>

          <p className="text-gray-700 text-sm mb-6">
            <span className="text-[#1e3a5f] font-semibold">Meta:</span> 100% de
            cumplimiento de actividades programadas.
          </p>
          <div className="flex justify-center items-center">

          <ResultCarousel images={[
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398722/respuestas_forms_mejoras/mejora_26385667_despues.jpg",
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398723/respuestas_forms_mejoras/mejora_4f853e77_despues.jpg",
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398725/respuestas_forms_mejoras/mejora_a85391ea_despues.jpg",
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398728/respuestas_forms_mejoras/mejora_7bfdf282_despues.jpg",
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398730/respuestas_forms_mejoras/mejora_5ae5351e_despues.jpg",
          "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398732/respuestas_forms_mejoras/mejora_c6d4db10_despues.jpg",
            ]} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomCard;

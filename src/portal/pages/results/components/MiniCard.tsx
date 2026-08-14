import { Card, CardContent } from "@/components/ui/card";
import { DemiCircleChart } from "./DemiCircleChart";
import { useNavigate } from "react-router";
import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { removeAccents } from "@/lib/handleString";
import type { CustomData } from "./CustomCard";

interface MiniCardProps {
  title: string;
  data?: CustomData;
  redirectPath?: string;
  facility: string;
}

const MiniCard = ({ title, data, redirectPath,facility }: MiniCardProps) => {
  const navigate = useNavigate()
  return (
    <Card onClick={()=>navigate(`${redirectPath}${normalizarTexto(removeAccents(facility)).toLowerCase().replaceAll(" ","-")}`)} className="cursor-pointer">
      <CardContent>
        <h3 className="text-gray-700 text-md mb-2 text-center">
          {title}
        </h3>

        <div className="relative h-45 w-full">
          <DemiCircleChart
            done={data?.done ?? 0}
            pending={data?.inProgress ?? 0}
          />
        </div>

        <p className="text-4xl font-bold text-center">
          {data?.total ?? 0}
        </p>
      </CardContent>
    </Card>
  );
};

export default MiniCard;
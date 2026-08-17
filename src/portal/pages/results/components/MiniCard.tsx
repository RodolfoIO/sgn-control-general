import { Card, CardContent } from "@/components/ui/card";
import { DemiCircleChart } from "./DemiCircleChart";
import { useNavigate } from "react-router";
import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { removeAccents } from "@/lib/handleString";
import type { CustomData } from "./CustomCard";
import { Loader2 } from "lucide-react";

interface MiniCardProps {
  title: string;
  data?: CustomData;
  redirectPath?: string;
  facility: string;
  isDataLoading: boolean;
}

const MiniCard = ({
  title,
  data,
  redirectPath,
  facility,
  isDataLoading,
}: MiniCardProps) => {
  const navigate = useNavigate();

  const handleClick = () => {
    if (isDataLoading || !redirectPath) return;

    navigate(
      `${redirectPath}${normalizarTexto(removeAccents(facility))
        .toLowerCase()
        .replaceAll(" ", "-")}`,
    );
  };

  return (
    <Card
      onClick={handleClick}
      className={isDataLoading ? "cursor-default" : "cursor-pointer"}
    >
      <CardContent>
        <h3 className="text-gray-700 text-md mb-2 text-center">
          {title}
        </h3>

        
          
            <div className="relative h-45 w-full">
            {isDataLoading ? (
          <div className="flex h-55 items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-gray-500" />
          </div>
        ) : (<DemiCircleChart
                done={data?.done ?? 0}
                pending={data?.inProgress ?? 0}
              />)}
            </div>

            <p className="text-4xl font-bold text-center">
              {data?.total ?? 0}
            </p>
          
        
      </CardContent>
    </Card>
  );
};

export default MiniCard;
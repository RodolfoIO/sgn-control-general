import type { TravelComissions } from "@/interfaces/travelComissions.interface";
import ProgressBar from "./ProgressBar";
import TravelActivitiesList from "./TravelActivitiesList";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  commission: Partial<TravelComissions>;
}

export default function TravelCommissionCard({
  commission,
}: Props) {
  const activities = commission.actividades ?? [];

  return (
    <div className="mb-2 rounded-lg border bg-white p-10">
      <h2 className="mb-0.5 text-2xl">
        {commission.instalacion_nombre ?? "Sin instalación"}
      </h2>

      <p>
        <strong>Fecha:</strong>{" "}
        {commission.fecha_comision?.toLocaleDateString() ?? "Sin fecha"}
      </p>

      <ProgressBar activities={activities} />

      <hr />

      <Button className="my-4">
        <Plus/>
        Agregar reporte
      </Button>

      <TravelActivitiesList activities={activities} />
    </div>
  );
}
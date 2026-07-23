import type { Reporte } from "@/interfaces/travels/travelInforms.interface";
import StatusBadge from "./StatusBadge";
import { handleDate } from "@/lib/handleDate";

interface Props {
  activity: Reporte;
}

export default function TravelActivityItem({ activity }: Props) {
  return (
    <div className="border p-4 rounded-lg mb-2">
      <div className="flex justify-between items-center">
        <strong>{activity.descripcion}</strong>

        <StatusBadge status={activity.estado} />
      </div>

      <small>Finaliza: {handleDate(activity.fecha_fin)}</small>
    </div>
  );
}

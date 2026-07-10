import type { TravelActivity } from "@/interfaces/travelComissions.interface";
import StatusBadge from "./StatusBadge";

interface Props {
  activity: TravelActivity;
}

export default function TravelActivityItem({ activity }: Props) {
  return (
    <div className="border p-4 rounded-lg mb-2">
      <div className="flex justify-between items-center">
        <strong>{activity.descripcion}</strong>

        <StatusBadge status={activity.estado} />
      </div>

      <small>Finaliza: {activity.fecha_fin.toLocaleDateString()}</small>
    </div>
  );
}

import { useEffect, useState } from "react";
import type { Priority, ReportStatus, TravelInformReport } from "@/interfaces/travels/travelInforms.interface";
import StatusBadge from "./StatusBadge";
import { handleDate } from "@/lib/handleDate";

interface Props {
  activity: TravelInformReport;
}

export default function TravelActivityItem({ activity }: Props) {
  const [status, setStatus] = useState<ReportStatus | Priority>("pendiente")
  useEffect(() => {
    setStatus(activity.estado);
  }, [])
  
  return (
    <div className="border p-4 rounded-lg mb-2">
      <div className="grid grid-cols-5">
        <div className="flex flex-col col-span-2">
          <strong className="text-md">{activity.descripcion}</strong>
          <small>Inicio: {handleDate(activity.fecha_inicio)}</small>
          <small>Finaliza: {handleDate(activity.fecha_fin)}</small>
          {activity.observacion && <small>Observaciones: {activity.observacion}</small>}
        </div>

        <div className="flex col-span-2 items-center justify-end">
          <div className="flex flex-row gap-4">
            <StatusBadge status={activity.prioridad} />
            <StatusBadge status={activity.estado} />
          </div>
        </div>

        <div className="flex justify-end">
          {activity.url_imagen && (
            <img
              src={activity.url_imagen}
              alt="Imagen de prueba"
              className="h-30 rounded-xl"
            />
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import type {
  Priority,
  ReportStatus,
  TravelInformReport,
} from "@/interfaces/travels/travelInforms.interface";
import StatusBadge from "./StatusBadge";
import { handleDate } from "@/lib/handleDate";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import UpdateReportDialog from "./UpdateReportDialog";

interface Props {
  activity: TravelInformReport;
}

export default function TravelActivityItem({ activity }: Props) {
  const [status, setStatus] = useState<ReportStatus | Priority>("pendiente");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setStatus(activity.estado);
  }, []);
  const handleEdit = () => {
    setOpen(true);
    console.log(activity.id);
  };
  return (
    <div className="border rounded-lg p-4 mb-2">
      <div className="grid grid-cols-7 gap-4 items-center">
        {/* Descripción */}
        <div className="col-span-3 flex flex-col gap-3">
          <strong className="text-lg">{activity.descripcion}</strong>

          <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
            <span>Inicio: {handleDate(activity.fecha_inicio)}</span>
            <span>Finaliza: {handleDate(activity.fecha_fin)}</span>
          </div>

          {activity.observacion && (
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Observaciones:</span>{" "}
              {activity.observacion}
            </p>
          )}
        </div>

        {/* Estados */}
        <div className="col-span-2 flex justify-center">
          <div className="flex gap-4">
            <StatusBadge status={activity.prioridad} />
            <StatusBadge status={activity.estado} />
          </div>
        </div>

        {/* Imagen + acciones */}
        <div className="col-span-2 flex justify-end items-center gap-3">
          {activity.url_imagen && (
            <img
              src={activity.url_imagen}
              alt="Imagen de la actividad"
              className="h-28 rounded-lg"
            />
          )}

          <div className="flex flex-col gap-2">
            <Button size="sm" variant="outline" onClick={handleEdit}>
              <Pencil className="h-4 w-4" />
            </Button>

            <Button size="sm" variant="destructive" onClick={handleEdit}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <UpdateReportDialog report={activity} open={open} setOpen={setOpen} />
    </div>
  );
}

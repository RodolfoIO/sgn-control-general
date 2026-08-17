import { useState } from "react";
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
import DropdownBadge from "./DropdownBadge";
import { toast } from "sonner";
import {
  useDeleteInformFacilityReportMutation,
  useUpdateInformFacilityReportMutation,
} from "@/queries/travels/useTravelsQuery";
import DeleteReportDialog from "./DeleteReportDialog";

interface Props {
  activity: TravelInformReport;
  es_confirmado: boolean;
}

export default function TravelActivityItem({ activity, es_confirmado }: Props) {
  const [status, setStatus] = useState<ReportStatus | Priority>(
    activity.estado,
  );
  const [open, setOpen] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);

  const { mutateAsync: updateReport } = useUpdateInformFacilityReportMutation();
  const { mutateAsync: deleteReport, isPending: isDeleting } =
    useDeleteInformFacilityReportMutation();

  const handleStatusChange = async (newStatus: ReportStatus) => {
    if (newStatus === activity.estado) return;

    try {
      await updateReport({ id: activity.id, estado: newStatus });
      setStatus(newStatus);
      toast("Estado actualizado correctamente");
    } catch (error) {
      console.error("Error al actualizar el estado:", error);
      toast.error("No fue posible actualizar el estado");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteReport(activity);
      toast("Reporte eliminado correctamente");
      setOpenDeleteDialog(false);
    } catch (error) {
      console.error("Error al eliminar el reporte:", error);
      toast.error("No fue posible eliminar el reporte");
    }
  };

  const handleEdit = () => {
    setOpen(true);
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
              <span className="font-medium">Observaciones:</span>
              {activity.observacion}
            </p>
          )}
        </div>

        {/* Estados */}
        <div className="col-span-2 flex justify-center">
          <div className="flex gap-4">
            <StatusBadge status={activity.prioridad} />
            {!es_confirmado ? (
              <DropdownBadge status={status} setValue={handleStatusChange} />
            ) : (
              <StatusBadge status={activity.estado} />
            )}
          </div>
        </div>

        {/* Imagen + acciones */}
        <div className="col-span-2 flex justify-end items-center gap-3">
          {activity.url_imagen && (
            <img
              onClick={() => window.open(activity.url_imagen, "_blank")}
              src={activity.url_imagen}
              alt="Imagen de la actividad"
              className="h-28 rounded-lg cursor-pointer"
            />
          )}

          {!es_confirmado && (
            <div className="flex flex-col gap-2">
              <Button size="sm" variant="outline" onClick={handleEdit}>
                <Pencil className="h-4 w-4" />
              </Button>

              <Button
                size="sm"
                variant="destructive"
                onClick={() => setOpenDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
      <UpdateReportDialog report={activity} open={open} setOpen={setOpen} />
      <DeleteReportDialog
        open={openDeleteDialog}
        isDeleting={isDeleting}
        onOpenChange={setOpenDeleteDialog}
        onConfirm={handleDelete}
      />
    </div>
  );
}

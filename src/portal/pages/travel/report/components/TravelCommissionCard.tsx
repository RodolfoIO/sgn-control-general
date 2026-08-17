import ProgressBar from "./ProgressBar";
import TravelActivitiesList from "./TravelActivitiesList";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { handleDate } from "@/lib/handleDate";
import type { TravelInformFacility } from "@/interfaces/travels/travelInforms.interface";
import { useState } from "react";
import AddReportDialog from "./AddReportDialog";
import DeleteFacilityDialog from "./DeleteFacilityDialog";
import { useDeleteInformFacilityMutation } from "@/queries/travels/useTravelsQuery";
import { toast } from "sonner";

interface Props {
  inform: TravelInformFacility;
  es_confirmado: boolean;
}

export default function TravelCommissionCard({ inform, es_confirmado }: Props) {
  const [open, setOpen] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const { mutateAsync: deleteFacility, isPending: isDeleting } =
    useDeleteInformFacilityMutation();
  const activities = inform.reportes ?? [];

  const handleDelete = async () => {
    try {
      await deleteFacility(inform);
      toast("Instalación eliminada correctamente");
      setOpenDeleteDialog(false);
    } catch (error) {
      console.error("Error al eliminar la instalación:", error);
      toast.error("No fue posible eliminar la instalación");
    }
  };

  return (
    <div className="mb-2 rounded-lg border bg-white p-10">
      <h2 className="mb-0.5 text-2xl">
        {inform.instalacion_nombre ?? "Sin instalación"}
      </h2>

      <p>
        <strong>Fecha de visita:</strong>{" "}
        {handleDate(inform.fecha_inicio) ?? "Sin fecha"}
        {inform.fecha_inicio === inform.fecha_fin
          ? ""
          : ` - ${handleDate(inform.fecha_fin)}`}
      </p>

      <ProgressBar activities={activities} />

      <hr />
      {!es_confirmado && (
        <div className="my-4 flex gap-2">
          <Button onClick={() => setOpen(true)}>
            <Plus />
            Agregar reporte
          </Button>
          <Button
            variant="destructive"
            onClick={() => setOpenDeleteDialog(true)}
          >
            <Trash2 />
            Eliminar instalación
          </Button>
        </div>
      )}

      <TravelActivitiesList reports={activities} es_confirmado={es_confirmado} />
      <AddReportDialog
        open={open}
        setOpen={setOpen}
        informeInstalacionId={inform.id}
        fechaInicio={inform.fecha_inicio}
      />
      <DeleteFacilityDialog
        open={openDeleteDialog}
        isDeleting={isDeleting}
        onOpenChange={setOpenDeleteDialog}
        onConfirm={handleDelete}
      />
    </div>
  );
}

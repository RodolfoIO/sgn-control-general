import ProgressBar from "./ProgressBar";
import TravelActivitiesList from "./TravelActivitiesList";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { handleDate } from "@/lib/handleDate";
import type { TravelInformFacility } from "@/interfaces/travels/travelInforms.interface";
import { useState } from "react";
import AddReportDialog from "./AddReportDialog";
import { useGetTravelInformFacilityReportQuery } from "@/queries/travels/useTravelsQuery";

interface Props {
  inform: Partial<TravelInformFacility>;
  es_confirmado: boolean;
}

export default function TravelCommissionCard({ inform, es_confirmado }: Props) {
  if (!inform.id) return;
  const [open, setOpen] = useState(false);
  const { data: activities } = useGetTravelInformFacilityReportQuery(inform.id);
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
        <Button className="my-4" onClick={() => setOpen(true)}>
          <Plus />
          Agregar reporte
        </Button>
      )}

      <TravelActivitiesList reports={activities} />
      <AddReportDialog
        open={open}
        setOpen={setOpen}
        informeInstalacionId={inform.id!}
        fechaInicio={inform.fecha_inicio!}
      />
    </div>
  );
}

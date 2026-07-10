import type { TravelComissions } from "@/interfaces/travelComissions.interface";
import ProgressBar from "./ProgressBar";
import TravelActivitiesList from "./TravelActivitiesList";

interface Props {
  commission: TravelComissions;
}

export default function TravelCommissionCard({
  commission,
}: Props) {
  return (
    <div
    className="mb-2 border rounded-lg bg-white p-10"
    >
      <h2 className="text-2xl mb-0.5">{commission.instalacion_nombre}</h2>

      <p>
        <strong>Colaborador:</strong>{" "}
        {commission.colaborador_nombre}
      </p>

      <p>
        <strong>Fecha:</strong>{" "}
        {commission.fecha_comision.toLocaleDateString()}
      </p>

      <ProgressBar activities={commission.actividades} />

      <hr  />

      <TravelActivitiesList
        activities={commission.actividades}
      />
    </div>
  );
}
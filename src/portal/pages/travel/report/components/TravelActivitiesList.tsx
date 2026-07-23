import TravelActivityItem from "./TravelActivityItem";
import type { TravelInformReport } from "@/interfaces/travels/travelInforms.interface";

interface Props {
  reports: TravelInformReport[];
}

export default function TravelActivitiesList({
  reports,
}: Props) {
  if (reports.length === 0) {
    return <p>No existen actividades.</p>;
  }

  return (
    <>
    <h1 className="text-2xl mb-2">Deficiencias encontradas</h1>

      {reports.map((activity) => (
        <TravelActivityItem
          key={activity.id}
          activity={activity}
        />
      ))}
    </>
  );
}
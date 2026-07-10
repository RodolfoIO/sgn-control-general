import type { TravelActivity } from "@/interfaces/travelComissions.interface";
import TravelActivityItem from "./TravelActivityItem";

interface Props {
  activities: TravelActivity[];
}

export default function TravelActivitiesList({
  activities,
}: Props) {
  if (activities.length === 0) {
    return <p>No existen actividades.</p>;
  }

  return (
    <>
    <h1 className="text-2xl mb-2">Deficiencias encontradas</h1>

      {activities.map((activity) => (
        <TravelActivityItem
          key={activity.id}
          activity={activity}
        />
      ))}
    </>
  );
}
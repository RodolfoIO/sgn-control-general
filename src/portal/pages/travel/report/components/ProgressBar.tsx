import type { TravelActivity } from "@/interfaces/travelComissions.interface";

interface Props {
  activities: TravelActivity[];
}

export default function ProgressBar({ activities }: Props) {
  const completed = activities.filter(
    (a) => a.estado === "finalizada"
  ).length;

  const progress =
    activities.length === 0
      ? 0
      : (completed / activities.length) * 100;

  return (
    <div>
      <div
        style={{
          height: 10,
          background: "#E5E7EB",
          borderRadius: 20,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${progress}%`,
            height: "100%",
            background: "#2563EB",
            transition: ".4s",
          }}
        />
      </div>

      <small>
        {completed}/{activities.length} actividades
      </small>
    </div>
  );
}
import type { TravelInformReport } from "@/interfaces/travels/travelInforms.interface";

interface Props {
  activities: TravelInformReport[] | undefined;
}

export default function ProgressBar({ activities = []}: Props) {
  const data = activities ?? [];

  const completed = data.filter(
    (activity) => activity.estado === "finalizada"
  ).length;

  const progress =
    data.length === 0 ? 0 : (completed / data.length) * 100;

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
        {completed}/{data.length} actividades
      </small>
    </div>
  );
}
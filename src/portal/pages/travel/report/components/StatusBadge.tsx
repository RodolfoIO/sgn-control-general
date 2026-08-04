import type {
  Priority,
  ReportStatus,
} from "@/interfaces/travels/travelInforms.interface";

interface Props {
  status: ReportStatus | Priority;
}

const STATUS_CONFIG: Record<
  ReportStatus | Priority,
  {
    label: string;
    color: string;
  }
> = {
  pendiente: {
    label: "Pendiente",
    color: "#9CA3AF",
  },
  "en curso": {
    label: "En curso",
    color: "#3B82F6",
  },
  "en ejecucion": {
    label: "En ejecucion",
    color: "#F59E0B",
  },
  finalizada: {
    label: "Finalizada",
    color: "#22C55E",
  },
  "fuera de tiempo": {
    label: "Fuera de Tiempo",
    color: "#EF4444",
  },
  baja: {
    label: "Baja",
    color: "#9CA3AF",
  },
  media: {
    label: "Media",
    color: "#3B82F6",
  },
  alta: {
    label: "Alta",
    color: "#F59E0B",
  },
  urgente: {
    label: "Urgente",
    color: "#EF4444",
  },
};

export default function StatusBadge({ status }: Props) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className="cursor-pointer"
      style={{
        background: config.color,
        color: "white",
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {config.label}
    </span>
  );
}

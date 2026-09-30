import type {
  Priority,
  ReportStatus,
} from "@/interfaces/travels/travelInforms.interface";
import {
  REPORT_STATUS_COLORS,
  REPORT_STATUS_LABELS,
} from "../../helpers/reportStatus";

interface Props {
  status: ReportStatus | Priority;
}

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string }> = {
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
  const config = status in PRIORITY_CONFIG
    ? PRIORITY_CONFIG[status as Priority]
    : {
        label: REPORT_STATUS_LABELS[status as ReportStatus],
        color: REPORT_STATUS_COLORS[status as ReportStatus],
      };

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

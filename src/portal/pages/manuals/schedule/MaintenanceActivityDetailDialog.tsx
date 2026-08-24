import { CalendarDays, CalendarRange, MapPin, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MAINTENANCE_STATUS_COLORS,
  MAINTENANCE_STATUS_LABELS,
  type MaintenanceTask,
} from "./maintenanceScheduleGantt";

interface Props {
  task: MaintenanceTask | null;
  onOpenChange: (open: boolean) => void;
}

const formatDate = (value?: string | Date) => {
  if (!value) return "Sin fecha";
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "Sin fecha";

  return new Intl.DateTimeFormat("es-GT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

const DetailItem = ({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserRound;
  label: string;
  value: string;
}) => (
  <div className="flex gap-3 rounded-lg border bg-slate-50 p-3">
    <Icon className="mt-0.5 size-4 shrink-0 text-slate-500" />
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 wrap-break-words text-sm font-medium text-slate-800">
        {value}
      </p>
    </div>
  </div>
);

const MaintenanceActivityDetailDialog = ({ task, onOpenChange }: Props) => {
  const activity = task?.activity;

  return (
    <Dialog open={Boolean(task)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {task && activity && (
          <>
            <DialogHeader>
              <div className="mb-1 flex flex-wrap items-center gap-2 pr-8">
                <Badge
                  style={{
                    backgroundColor: MAINTENANCE_STATUS_COLORS[task.estado],
                    color: "white",
                  }}
                >
                  {MAINTENANCE_STATUS_LABELS[task.estado]}
                </Badge>
                <Badge variant="outline">{activity.mes}</Badge>
                <Badge variant="outline">ID: {task.id}</Badge>
              </div>
              <DialogTitle className="text-xl leading-snug">{task.text}</DialogTitle>
              <DialogDescription>
                Actividad programada del Manual de Mantenimiento Funcional.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem icon={MapPin} label="Instalación deportiva" value={task.instalacion} />
              <DetailItem icon={UserRound} label="Responsable" value={activity.administrador || activity.nombre_quien_ingreso || "Sin responsable"} />
              <DetailItem icon={CalendarRange} label="Período programado" value={`${formatDate(activity.fecha_inicio)} – ${formatDate(activity.fecha_fin)}`} />
              <DetailItem icon={CalendarDays} label="Fecha reprogramada" value={activity.estado === "Reprogramado" ? formatDate(activity.fecha_reprogramacion) : "No aplica"} />
            </div>

            <div className="rounded-lg border p-4">
              <p className="text-xs font-medium text-muted-foreground">Área y acción</p>
              <p className="mt-1 text-sm text-slate-700">{activity.area} · {activity.accion}</p>
            </div>

            {activity.motivo_reprogramacion && (
              <div className="rounded-lg border p-4">
                <p className="text-xs font-medium text-muted-foreground">Motivo de reprogramación</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{activity.motivo_reprogramacion}</p>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default MaintenanceActivityDetailDialog;

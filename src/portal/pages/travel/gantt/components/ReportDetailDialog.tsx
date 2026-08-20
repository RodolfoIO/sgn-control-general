import {
  CalendarDays,
  CalendarRange,
  Camera,
  MapPin,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { FacilityReportTask } from "../helpers/facilityReportGantt";
import {
  REPORT_STATUS_COLORS,
  REPORT_STATUS_LABELS,
} from "../helpers/facilityReportGantt";

interface Props {
  task: FacilityReportTask | null;
  onOpenChange: (open: boolean) => void;
}

const formatDate = (value?: string) => {
  if (!value) return "Sin fecha";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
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

const ReportDetailDialog = ({ task, onOpenChange }: Props) => {
  const photoUrl = task?.report.url_imagen?.trim();

  return (
    <Dialog open={Boolean(task)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {task && (
          <>
            <DialogHeader>
              <div className="mb-1 flex flex-wrap items-center gap-2 pr-8">
                <Badge className="capitalize" variant="outline">
                  {task.report.tipo_reporte}
                </Badge>
                <Badge
                  style={{
                    backgroundColor: REPORT_STATUS_COLORS[task.estado],
                    color: "white",
                  }}
                >
                  {REPORT_STATUS_LABELS[task.estado]}
                </Badge>
                <Badge className="capitalize" variant="secondary">
                  Prioridad {task.prioridad}
                </Badge>
              </div>
              <DialogTitle className="text-xl leading-snug">
                {task.text}
              </DialogTitle>
              <DialogDescription>
                Detalle del reporte registrado en el informe de visita.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem
                icon={MapPin}
                label="Instalación deportiva"
                value={task.instalacion}
              />
              <DetailItem
                icon={UserRound}
                label="Realizado por"
                value={task.responsable || "Sin responsable"}
              />
              <DetailItem
                icon={CalendarDays}
                label="Fecha de elaboración"
                value={formatDate(task.fechaElaboracion)}
              />
              <DetailItem
                icon={CalendarRange}
                label="Período del reporte"
                value={`${formatDate(task.fechaInicio)} – ${formatDate(task.fechaFin)}`}
              />
            </div>

            {task.report.observacion && (
              <div className="rounded-lg border p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  Observaciones
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                  {task.report.observacion}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Camera className="size-4 text-slate-500" />
                Fotografía
              </div>
              {photoUrl ? (
                <a
                  href={photoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-xl border bg-slate-100"
                  title="Abrir fotografía en una pestaña nueva"
                >
                  <img
                    src={photoUrl}
                    alt={`Fotografía del reporte ${task.text}`}
                    className="max-h-105 w-full object-contain"
                    loading="lazy"
                  />
                </a>
              ) : (
                <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed bg-slate-50 text-sm text-muted-foreground">
                  <Camera className="mb-2 size-7 text-slate-400" />
                  Este reporte no tiene fotografía.
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ReportDetailDialog;

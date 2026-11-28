import { Camera, ExternalLink, FileCheck2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { normalizeEvidenceUrl } from "@/helpers/normalizeEvidenceUrl";
import type { TravelInformReport } from "@/interfaces/travels/travelInforms.interface";
import { getEffectiveReportStatus } from "../helpers/reportStatus";

interface EvidenceImageProps {
  emptyMessage: string;
  label: string;
  url?: string;
}

const EvidenceImage = ({ emptyMessage, label, url }: EvidenceImageProps) => {
  const evidenceUrl = normalizeEvidenceUrl(url);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {evidenceUrl ? (
        <a
          href={evidenceUrl}
          target="_blank"
          rel="noreferrer"
          className="group block overflow-hidden rounded-xl border bg-slate-50"
          title={`Abrir ${label.toLowerCase()} en una pestaña nueva`}
        >
          <img
            src={evidenceUrl}
            alt={label}
            className="max-h-80 w-full object-contain"
            loading="lazy"
          />
          <span className="flex items-center justify-center gap-1.5 border-t bg-white px-3 py-2 text-xs font-medium text-primary group-hover:underline">
            Abrir evidencia
            <ExternalLink className="size-3.5" />
          </span>
        </a>
      ) : (
        <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed bg-slate-50 px-4 text-center text-sm text-muted-foreground">
          <Camera className="mb-2 size-7 text-slate-400" />
          {emptyMessage}
        </div>
      )}
    </div>
  );
};

interface Props {
  report: TravelInformReport;
}

const VisitReportEvidence = ({ report }: Props) => {
  const status = getEffectiveReportStatus(report);
  const hasCompletionData = Boolean(
    report.url_imagen_despues?.trim() || report.observacion_finalizado?.trim(),
  );
  const showCompletion = status === "finalizada" || hasCompletionData;

  return (
    <section className="space-y-3 rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Camera className="size-4 text-slate-500" />
          Evidencias
        </div>
        {status === "finalizada" && (
          <Badge variant="secondary" className="gap-1">
            <FileCheck2 className="size-3.5" />
            Actividad finalizada
          </Badge>
        )}
      </div>

      <div className={`grid gap-4 ${showCompletion ? "md:grid-cols-2" : ""}`}>
        <EvidenceImage
          label="Imagen de referencia"
          url={report.url_imagen}
          emptyMessage="No se registró una imagen de referencia."
        />
        {showCompletion && (
          <EvidenceImage
            label="Evidencia de finalización"
            url={report.url_imagen_despues}
            emptyMessage="No se registró una evidencia de finalización."
          />
        )}
      </div>

      {showCompletion && (
        <div className="rounded-lg border bg-slate-50 p-3">
          <p className="text-xs font-medium text-muted-foreground">
            Trabajos realizados
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
            {report.observacion_finalizado?.trim() ||
              "No se registró una descripción de los trabajos realizados."}
          </p>
        </div>
      )}
    </section>
  );
};

export default VisitReportEvidence;

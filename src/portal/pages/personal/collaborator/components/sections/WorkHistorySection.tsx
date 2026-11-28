import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Briefcase, XCircle } from 'lucide-react';
import SectionCard from '../SectionCard';
import type { HistorialPlazasColaborador } from '@/interfaces/personal/collaborator.interface';
import { dateDiff, handleDate } from '@/lib/handleDate';


interface Props {
  data: HistorialPlazasColaborador[];
  onCancelScheduled?: (asignacion: HistorialPlazasColaborador) => void;
  cancellingId?: string | null;
}

const statusLabels: Record<HistorialPlazasColaborador["estado"], string> = {
  vigente: "Vigente",
  programada: "Programada",
  finalizada: "Finalizada",
  anulada: "Anulada",
};

const statusVariants: Record<
  HistorialPlazasColaborador["estado"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  vigente: "default",
  programada: "secondary",
  finalizada: "outline",
  anulada: "destructive",
};

export default function WorkHistorySection({
  data,
  onCancelScheduled,
  cancellingId,
}: Props) {

  return (
    <>
      <SectionCard title="Recorrido Laboral - CDAG">
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin historial laboral.</p>
        ) : (
          <div className="flex flex-col gap-0">
            {data.map((job, idx) => (
              <div key={job.id} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full z-10">
                    <Briefcase className="h-4 w-4 text-primary" />
                  </div>
                  {idx < data.length - 1 && <div className="w-0.5 flex-1 bg-border my-1" />}
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{job.puesto}</p>
                      <p className="text-sm text-muted-foreground">{job.instalacion}</p>
                      <p className="text-xs text-muted-foreground">
                        {handleDate(job.fecha_inicio)} –{" "}
                        {job.fecha_fin
                          ? handleDate(job.fecha_fin)
                          : "Presente"}{" "}
                        · {dateDiff(job.fecha_inicio)}
                      </p>
                      {job.renglon && (
                        <p className="text-xs text-muted-foreground">
                          Renglón {job.renglon}
                        </p>
                      )}
                      {job.motivo_retiro && (
                        <p className="text-xs text-muted-foreground">
                          Motivo de finalización: {job.motivo_retiro}
                        </p>
                      )}
                      {job.motivo_cancelacion && (
                        <p className="text-xs text-muted-foreground">
                          Cancelación: {job.motivo_cancelacion}
                        </p>
                      )}
                      {job.motivo_correccion && (
                        <p className="text-xs text-muted-foreground">
                          Corrección: {job.motivo_correccion}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        Asignó: {job.asignado_por_nombre ?? "No registrado"}
                        {job.finalizado_por_nombre
                          ? ` · Finalizó: ${job.finalizado_por_nombre}`
                          : ""}
                        {job.cancelada_por_nombre
                          ? ` · Canceló: ${job.cancelada_por_nombre}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 shrink-0">
                      <Badge
                        variant={statusVariants[job.estado]}
                        className="text-xs"
                      >
                        {statusLabels[job.estado]}
                      </Badge>
                      {job.estado === "programada" && onCancelScheduled && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={cancellingId === job.id}
                          onClick={() => onCancelScheduled(job)}
                        >
                          <XCircle className="size-4" />
                          {cancellingId === job.id
                            ? "Cancelando..."
                            : "Cancelar"}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </>
  );
}

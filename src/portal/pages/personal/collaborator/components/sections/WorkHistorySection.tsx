import { Badge } from '@/components/ui/badge';
import { Briefcase } from 'lucide-react';
import SectionCard from '../SectionCard';
import type { HistorialPlazasColaborador } from '@/interfaces/personal/collaborator.interface';
import { dateDiff, handleDate } from '@/lib/handleDate';


interface Props {
  data: HistorialPlazasColaborador[];
}

export default function WorkHistorySection({ data }: Props) {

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
                      <p className="text-xs text-muted-foreground">{handleDate(job.fecha_inicio)} – {handleDate(job.fecha_fin) === "Sin información" ? 'Presente':handleDate(job.fecha_fin)} – ({dateDiff(job.fecha_inicio)}) </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 shrink-0">
                      <Badge variant={job.fecha_fin ? 'outline' : 'default'} className="text-xs">{job.fecha_fin ? 'Anterior' : 'Actual'}</Badge>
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

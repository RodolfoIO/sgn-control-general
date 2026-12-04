import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ExternalLink,
  History,
  MapPin,
  Pencil,
  UserRound,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatDateOnly,
  formatDateTime,
  MAINTENANCE_HISTORY_LABELS,
  MAINTENANCE_STATUS_COLORS,
  MAINTENANCE_STATUS_LABELS,
} from "@/features/functionalMaintenance/helpers";
import type {
  MaintenanceHistoryEntry,
  MaintenanceProgramacion,
} from "@/interfaces/functionalMaintenance.interface";
import { useMaintenanceHistoryQuery } from "@/queries/useFunctionalMaintenanceQuery";

interface MaintenanceProgramacionDetailDialogProps {
  programacion: MaintenanceProgramacion | null;
  canEdit: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (programacion: MaintenanceProgramacion) => void;
  onFinalize: (programacion: MaintenanceProgramacion) => void;
  onReassign: (programacion: MaintenanceProgramacion) => void;
}

const DetailItem = ({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserRound;
  label: string;
  value: string;
}) => (
  <div className="flex gap-3 rounded-lg border p-3">
    <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-medium">{value}</p>
    </div>
  </div>
);

const extractProgramacion = (value: unknown) => {
  if (!value || typeof value !== "object") return null;
  const programacion = (value as Record<string, unknown>).programacion;
  if (!programacion || typeof programacion !== "object") return null;
  return programacion as Record<string, unknown>;
};

const historyActor = (entry: MaintenanceHistoryEntry) =>
  entry.cambiado_por_nombre || "Sistema";

const HistoryRow = ({ entry }: { entry: MaintenanceHistoryEntry }) => {
  const before = extractProgramacion(entry.datos_anteriores);
  const after = extractProgramacion(entry.datos_nuevos);
  const previousResponsible =
    typeof before?.responsable_nombre === "string"
      ? before.responsable_nombre
      : null;
  const nextResponsible =
    typeof after?.responsable_nombre === "string" ? after.responsable_nombre : null;
  const responsibleChanged =
    previousResponsible &&
    nextResponsible &&
    previousResponsible !== nextResponsible;

  return (
    <li className="rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="outline">
          {MAINTENANCE_HISTORY_LABELS[entry.operacion]}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {formatDateTime(entry.cambiado_at)}
        </span>
      </div>
      <p className="mt-2 text-sm font-medium">{historyActor(entry)}</p>
      {responsibleChanged && (
        <p className="mt-1 text-xs text-muted-foreground">
          Responsable: {previousResponsible} → {nextResponsible}
        </p>
      )}
      {entry.motivo && (
        <p className="mt-1 text-xs text-muted-foreground">{entry.motivo}</p>
      )}
    </li>
  );
};

export const MaintenanceProgramacionDetailDialog = ({
  programacion,
  canEdit,
  onOpenChange,
  onEdit,
  onFinalize,
  onReassign,
}: MaintenanceProgramacionDetailDialogProps) => {
  const isOpen = Boolean(programacion);
  const historyQuery = useMaintenanceHistoryQuery(programacion?.id ?? null, isOpen);
  const canManage = canEdit && Boolean(programacion) && !programacion?.finalizada;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {programacion?.trabajo_nombre ?? "Actividad de mantenimiento"}
            {programacion && (
              <Badge variant="outline" className="gap-1.5 font-normal">
                <span
                  className="size-2 rounded-full"
                  style={{
                    backgroundColor: MAINTENANCE_STATUS_COLORS[programacion.estado],
                  }}
                />
                {MAINTENANCE_STATUS_LABELS[programacion.estado]}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {programacion?.instalacion_nombre ?? ""}
            {programacion?.region ? ` · ${programacion.region}` : ""}
          </DialogDescription>
        </DialogHeader>

        {programacion && (
          <Tabs defaultValue="detail" className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="detail">Detalle</TabsTrigger>
              <TabsTrigger value="history">
                <History className="mr-2 size-4" />
                Historial
              </TabsTrigger>
            </TabsList>

            <TabsContent value="detail" className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <DetailItem
                  icon={CalendarDays}
                  label="Inicio"
                  value={formatDateOnly(programacion.fecha_inicio)}
                />
                <DetailItem
                  icon={CalendarRange}
                  label="Finalización programada"
                  value={formatDateOnly(programacion.fecha_fin)}
                />
                <DetailItem
                  icon={UserRound}
                  label="Responsable"
                  value={programacion.responsable_nombre}
                />
                <DetailItem
                  icon={MapPin}
                  label="Tipo de elemento"
                  value={programacion.tipo_elemento_nombre}
                />
              </div>

              <div className="rounded-lg border p-3">
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="size-4" />
                  Áreas incluidas ({programacion.areas.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {programacion.areas.map((area) => (
                    <Badge
                      key={area.area_id}
                      variant="secondary"
                      className="font-normal"
                      title={area.ruta}
                    >
                      {area.nombre}
                    </Badge>
                  ))}
                </div>
              </div>

              {programacion.observaciones && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Observaciones</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {programacion.observaciones}
                  </p>
                </div>
              )}

              {programacion.finalizada && (
                <>
                  <Separator />
                  <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <CheckCircle2 className="size-4" />
                      Actividad finalizada
                    </p>
                    <p className="whitespace-pre-wrap text-sm">
                      {programacion.finalizacion_descripcion}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(programacion.finalizado_at)}
                      </span>
                      {programacion.finalizacion_evidencia_url && (
                        <Button asChild size="sm" variant="outline">
                          <a
                            href={programacion.finalizacion_evidencia_url}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            <ExternalLink className="mr-2 size-4" />
                            Ver evidencia
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="history">
              {historyQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : historyQuery.isError ? (
                <p className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">
                  No fue posible cargar el historial de la actividad.
                </p>
              ) : (historyQuery.data ?? []).length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                  La actividad no tiene movimientos registrados.
                </p>
              ) : (
                <ul className="space-y-2">
                  {(historyQuery.data ?? []).map((entry) => (
                    <HistoryRow key={entry.id} entry={entry} />
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        )}

        <DialogFooter className="flex-wrap gap-2">
          {canManage && programacion && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onReassign(programacion)}
              >
                <Users className="mr-2 size-4" />
                Reasignar
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => onEdit(programacion)}
              >
                <Pencil className="mr-2 size-4" />
                Editar
              </Button>
              <Button type="button" onClick={() => onFinalize(programacion)}>
                <CheckCircle2 className="mr-2 size-4" />
                Finalizar
              </Button>
            </>
          )}
          <Button
            type="button"
            variant={canManage ? "ghost" : "outline"}
            onClick={() => onOpenChange(false)}
          >
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

import type { ActivityData } from "@/interfaces/manualActivities.interface";
import {
  FileText,
  User,
  Timer,
  Calendar1,
} from "lucide-react";

interface ActivityDetailsProps {
  activity: ActivityData;
}

export function ActivityDetails({ activity }: ActivityDetailsProps) {
  const duration = activity.fecha_fin.localeCompare(activity.fecha_inicio) + 1;
  const hasBeforeImage =
    activity.url_antes_normalizado &&
    activity.url_antes_normalizado.trim() !== "";
  return (
    <>
      {/* Evidence Section (Bento / Comparative) */}
      <section className="mb-8">
        <h4 className="text-xl font-semibold text-(--on-surface) mb-4">
          {activity.area} - {activity.accion}
        </h4>
        <div className="flex items-center gap-2 mb-1">
          <span className="bg-(--secondary-container) text-(--on-secondary-container) px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
            <span className="w-1.5 h-1.5 bg-secondary rounded-full mr-1.5"></span>
            {activity.estatus}
          </span>
          <span className="text-(--on-surface-variant) text-sm">
            ID: {activity.id}
          </span>
        </div>
        <div
          className={`grid gap-4 ${
            hasBeforeImage ? "grid-cols-1 md:grid-cols-2" : "grid-cols-3"
          }`}
        >
          {/* Photo 1: Before */}
          {hasBeforeImage && (
            <div className="relative group bg-card border border-(--outline-variant) rounded-xl overflow-hidden shadow-sm">
              <div className="h-150 w-full overflow-hidden">
                <img
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  src={activity.url_antes_normalizado}
                  alt={`${activity.accion_especifica} antes`}
                />
              </div>

              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded text-xs font-semibold uppercase tracking-wider">
                Antes
              </div>

              <div className="absolute bottom-0 left-0 w-1 h-full bg-destructive"></div>
            </div>
          )}
          {/* Photo 2: After */}
          {!hasBeforeImage && (<div></div>)}
          <div className="relative group bg-card border border-(--outline-variant) rounded-xl overflow-hidden shadow-sm w-full">
    <div className={`${hasBeforeImage ? "h-150" : "h-100" } w-full overflow-hidden`}>
        <img
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            src={activity.url_despues_normalizado}
            alt={`${activity.accion_especifica} después`}
        />
    </div>
</div>
        </div>
      </section>

      {/* Info Panels (Bento Grid) */}
      <div className="grid gap-4">
        {/* Main Details Card */}
        <div className="md:col-span-2 bg-card p-6 rounded-xl border border-(--outline-variant) shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
          <div className="flex items-center gap-2 mb-4 text-primary">
            <FileText className="w-5 h-5" />
            <h5 className="text-xl font-semibold">
              {activity.accion_especifica}
            </h5>
            {(() => {
              switch (activity.estado) {
                case "En ejecución":
                  return (
                    <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
                      <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full mr-1.5"></span>
                      En Ejecución
                    </span>
                  );

                case "Reprogramado":
                  return (
                    <span className="bg-orange-100 text-orange-800 px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
                      <span className="w-1.5 h-1.5 bg-orange-500 rounded-full mr-1.5"></span>
                      Reprogramado
                    </span>
                  );

                case "Cancelado":
                  return (
                    <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
                      <span className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5"></span>
                      Cancelado
                    </span>
                  );

                case "Finalizado":
                  return (
                    <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1.5"></span>
                      Finalizado
                    </span>
                  );

                default:
                  return null;
              }
            })()}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex items-start gap-2">
              <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-(--on-surface-variant) font-bold">
                  Responsable
                </p>
                <p className="text-base text-(--on-surface)">
                  {activity.administrador}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                <Calendar1 className="w-5 h-5"/>
              </div>
              <div>
                <p className="text-sm text-(--on-surface-variant) font-bold">
                  Mes
                </p>
                <p className="text-base text-(--on-surface)">
                  {activity.mes}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-(--on-surface-variant) font-bold">
                  Duración
                </p>
                <p className="text-base text-(--on-surface)">
                  {duration} {duration === 1 ? "día" : "días"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

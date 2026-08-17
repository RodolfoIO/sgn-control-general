import type { MejorasInterface } from "@/interfaces/mejoras.interface";
import { FileText, Calendar1, Info } from "lucide-react";

interface ActivityDetailsProps {
  activity: MejorasInterface;
}

export function MejorasActivityDetails({ activity }: ActivityDetailsProps) {
  const hasBeforeImage =
    activity.imagen_antes && activity.imagen_antes.trim() !== "";
  return (
    <>
      {/* Evidence Section (Bento / Comparative) */}
      <section className="mb-8">
        <h4 className="text-xl font-semibold text-(--on-surface) mb-4">
          {activity.descripcion}
        </h4>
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
                  src={activity.imagen_antes}
                  alt={`${activity.descripcion} antes`}
                />
              </div>

              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded text-xs font-semibold uppercase tracking-wider">
                Antes
              </div>

              <div className="absolute bottom-0 left-0 w-1 h-full bg-destructive"></div>
            </div>
          )}
          {/* Photo 2: After */}
          {!hasBeforeImage && <div></div>}
          <div className="relative group bg-card border border-(--outline-variant) rounded-xl overflow-hidden shadow-sm w-full">
            <div
              className={`${hasBeforeImage ? "h-150" : "h-100"} w-full overflow-hidden`}
            >
              <img
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                src={activity.imagen_despues}
                alt={`${activity.descripcion} después`}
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
            <div className="flex flex-col">
              <div className="flex items-center gap-2 mb-1">

              <h4 className="text-xl font-semibold">
                Detalle la mejora realizada:
              </h4>
              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-1.5"></span>
              Mejora
            </span>
              </div>
              <h5 className="text-lg font-normal">{activity.detalles}</h5>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex items-start gap-2">
              <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-(--on-surface-variant) font-bold">
                  Tipo de gestión
                </p>
                {activity.tipo_gestion.split(",").map((gestion, index) => (
                  <p key={index} className="text-base text-(--on-surface)">
                    {gestion.trim()}
                  </p>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                <Calendar1 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-(--on-surface-variant) font-bold">
                  Mes
                </p>
                <p className="text-base text-(--on-surface)">{activity.mes}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

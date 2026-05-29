import {
  Calendar,
  MapPin,
  // Download,
  // Pencil,
  FileText,
  User,
  Timer,
  // Package,
  Layers,
  Brush,
  SprayCan,
  // ExternalLink,
} from "lucide-react"

const activityData = {
  id: "12",
  status: "Finalizado",
  title: "Gimnasio Nacional Teodoro Palacios Flores",
  date: "24 Mar 2026",
  location: "Guatemala",
  description:
    "Nivelación de caucho y cepillado profundo para recuperación de fibras. Se identificaron zonas de alta fricción en áreas de penalti que requirieron mayor densidad de material. El sistema de drenaje fue inspeccionado y se encuentra operativo al 100%.",
  technician: "Hugo Lepe",
  duration: "3 dias",
  beforeImage:
    "https://cdaggt-my.sharepoint.com/:i:/g/personal/rodolfo_izaguirre_cdag_com_gt/IQAi98gVF_jRTqh84zsZrjGvAXM40443cwo-c_65PhN_EXA?download=1",
  afterImage:
    "https://cdaggt-my.sharepoint.com/:i:/g/personal/rodolfo_izaguirre_cdag_com_gt/IQBb5XgFLTs0QY2I1q_ZaWjiAWZ6L6JUfSi_VPWpD8oP7Tc?download=1",
  materials: [
    { name: "Caucho granulado", quantity: "50 kg", icon: Layers },
    { name: "Cepillo industrial", quantity: "1 un.", icon: Brush },
    { name: "Limpiador anti-alga", quantity: "5 L", icon: SprayCan },
  ],
}

export function ManualsPage() {
  return (
    <div className="min-h-screen text-(--on-surface)">
      {/* Content Body */}
      <div className="p-4 md:p-8 max-w-360 mx-auto w-full">
        {/* Hero Header Section */}
        <section className="mb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="bg-(--secondary-container) text-(--on-secondary-container) px-2 py-1 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center">
                  <span className="w-1.5 h-1.5 bg-secondary rounded-full mr-1.5"></span>
                  {activityData.status}
                </span>
                <span className="text-(--on-surface-variant) text-sm">
                  ID: {activityData.id}
                </span>
              </div>
              <h3 className="text-2xl md:text-3xl font-bold text-(--on-surface) tracking-tight">
                {activityData.title}
              </h3>
              <div className="flex items-center gap-4 mt-2 text-(--on-surface-variant)">
                <div className="flex items-center gap-1">
                  <Calendar className="w-5 h-5" />
                  <span className="text-sm">{activityData.date}</span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="w-5 h-5" />
                  <span className="text-sm">{activityData.location}</span>
                </div>
              </div>
            </div>
            {/* <div className="flex gap-2">
              <button className="border border-(--outline-variant) text-(--on-surface) font-bold py-2 px-4 rounded-lg flex items-center gap-2 hover:bg-(--surface-container-low) transition-all">
                <Download className="w-5 h-5" />
                <span className="text-sm">Exportar PDF</span>
              </button>
              <button className="bg-primary text-primary-foreground font-bold py-2 px-4 rounded-lg flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all">
                <Pencil className="w-5 h-5" />
                <span className="text-sm">Editar</span>
              </button>
            </div> */}
          </div>
        </section>

        {/* Evidence Section (Bento / Comparative) */}
        <section className="mb-8">
          <h4 className="text-xl font-semibold text-(--on-surface) mb-4">
            Cambio de inodoro
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Photo 1: Before */}
            <div className="relative group bg-card border border-(--outline-variant) rounded-xl overflow-hidden shadow-sm">
              <div className="h-100 w-full overflow-hidden">
                <img
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  src={activityData.beforeImage}
                  alt="Césped sintético antes del mantenimiento mostrando zonas desgastadas"
                />
              </div>
              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded text-xs font-semibold uppercase tracking-wider">
                Antes
              </div>
              <div className="absolute bottom-0 left-0 w-1 h-full bg-destructive"></div>
            </div>
            {/* Photo 2: After */}
            <div className="relative group bg-card border border-(--outline-variant) rounded-xl overflow-hidden shadow-sm">
              <div className="h-100 w-full overflow-hidden">
                <img
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  src={activityData.afterImage}
                  alt="Césped sintético después del mantenimiento en condiciones óptimas"
                />
              </div>
              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded text-xs font-semibold uppercase tracking-wider">
                Después
              </div>
              <div className="absolute bottom-0 left-0 w-1 h-full bg-secondary"></div>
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
              <h5 className="text-xl font-semibold">Detalles del Trabajo</h5>
            </div>
            <p className="text-base text-(--on-surface) mb-6">
              {activityData.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="flex items-start gap-2">
                <div className="bg-(--surface-container-high) p-3 rounded-lg text-primary">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-(--on-surface-variant) font-bold">
                    Responsable
                  </p>
                  <p className="text-base text-(--on-surface)">
                    {activityData.technician}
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
                    {activityData.duration}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Materials & Inventory Card */}
{/*           
          <div className="bg-card p-6 rounded-xl border border-(--outline-variant) shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-(--tertiary-container)"></div>
            <div className="flex items-center gap-2 mb-4 text-(--on-tertiary-container)">
              <Package className="w-5 h-5" />
              <h5 className="text-xl font-semibold">Materiales Usados</h5>
            </div>
            <ul className="space-y-4">
              {activityData.materials.map((material, index) => {
                const IconComponent = material.icon
                return (
                  <li
                    key={index}
                    className="flex items-center justify-between p-2 bg-(--surface-container-low) rounded-lg border border-(--outline-variant)"
                  >
                    <div className="flex items-center gap-2">
                      <IconComponent className="w-5 h-5 text-(--on-surface-variant)" />
                      <span className="text-sm text-(--on-surface)">
                        {material.name}
                      </span>
                    </div>
                    <span className="text-sm font-medium bg-(--surface-container-high) px-2 py-1 rounded">
                      {material.quantity}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div className="mt-6 pt-4 border-t border-(--outline-variant)">
              <button className="w-full py-2 text-(--on-tertiary-container) font-bold text-sm flex items-center justify-center gap-2 hover:bg-(--surface-container-low) transition-colors rounded-lg">
                Ver Inventario Relacionado
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  )
}

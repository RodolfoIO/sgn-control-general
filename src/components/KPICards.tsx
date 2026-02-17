import { Card, CardContent } from "@/components/ui/card"
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  TrendingUp,
  ShieldAlert,
  MessageCircle,
} from "lucide-react"

interface KPIProps {
  metrics: {
    total: number
    abiertos: number
    enProgreso: number
    resueltos: number
    pendientes: number
    atrasados: number
    respondidos: number
    reabiertos: number
    tasaResolucion: string
    tasaRespuesta: string
    tasaAtraso: string
    tiempoPromedioDias: number
  }
}

export function KPICards({ metrics }: KPIProps) {
  const kpis = [
    {
      label: "Total Tickets",
      value: metrics.total,
      icon: ClipboardList,
      description: "Tickets registrados",
      accent: "text-foreground",
      bg: "bg-secondary",
    },
    // {
    //   label: "Tasa Resolución",
    //   value: `${metrics.tasaResolucion}%`,
    //   icon: TrendingUp,
    //   description: "Del total resueltos",
    //   accent: "text-primary",
    //   bg: "bg-primary/10",
    // },
    // {
    //   label: "Tiempo Promedio",
    //   value: `${metrics.tiempoPromedioDias}d`,
    //   icon: Clock,
    //   description: "Días para resolver",
    //   accent: "text-chart-2",
    //   bg: "bg-chart-2/10",
    // },
    // {
    //   label: "Tasa Respuesta",
    //   value: `${metrics.tasaRespuesta}%`,
    //   icon: MessageCircle,
    //   description: "Tickets respondidos",
    //   accent: "text-chart-3",
    //   bg: "bg-chart-3/10",
    // },
    {
      label: "Abiertos",
      value: metrics.abiertos,
      icon: ShieldAlert,
      description: "En proceso",
      accent: "text-orange-400",
      bg: "bg-chart-3/10",
    },
    {
      label: "Resueltos",
      value: metrics.resueltos,
      icon: CheckCircle2,
      description: "Finalizados",
      accent: "text-green-400",
      bg: "bg-primary/10",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-3">
      {kpis.map((kpi) => (
        <Card key={kpi.label} className="border-border/50 bg-card py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium text-muted-foreground">
                {kpi.label}
              </span>
              <div className={`rounded-md p-1.5 ${kpi.bg}`}>
                <kpi.icon className={`h-3.5 w-3.5 ${kpi.accent}`} />
              </div>
            </div>
            <div className={`text-4xl font-bold tracking-tight ${kpi.accent}`}>
              {kpi.value}
            </div>
            <p className="text-[16px] text-muted-foreground leading-tight">
              {kpi.description}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

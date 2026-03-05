import { Card, CardContent } from "@/components/ui/card"
import {
  ClipboardList,
  TrendingUp,
  ShieldCheckIcon,
} from "lucide-react"

interface KPIProps {
  metrics: {
    totalPresupuesto: number;
    totalTraslado: number;
    totalRequisiciones: number;
    totalVales: number;
    totalViaticos: number;
  }
  year: number
}

export function BudgetKPICards({ metrics, year }: KPIProps) {
  const kpis = [
    {
      label: `Presupuesto asignado ${year}`,
      value: metrics.totalPresupuesto.toLocaleString("es-GT", { style: "currency", currency: "GTQ" }),
      icon: ClipboardList,
      description: "Presupuesto asignado",
      accent: "text-foreground",
      bg: "bg-secondary",
    },
    {
      label: "Total traslados",
      value: metrics.totalTraslado.toLocaleString("es-GT", { style: "currency", currency: "GTQ" }),
      icon: TrendingUp,
      description: "Total traslados de fondos",
      accent: "text-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Total disponible",
      value: `${(metrics.totalPresupuesto - metrics.totalTraslado).toLocaleString("es-GT", { style: "currency", currency: "GTQ" })}`,
      icon: ShieldCheckIcon,
      description: "Presupuesto disponible",
      accent: "text-chart-2",
      bg: "bg-chart-2/10",
    },
    // {
    //   label: "Tasa Respuesta",
    //   value: `${metrics.tasaRespuesta}%`,
    //   icon: MessageCircle,
    //   description: "Tickets respondidos",
    //   accent: "text-chart-3",
    //   bg: "bg-chart-3/10",
    // },
    // {
    //   label: "Abiertos",
    //   value: metrics.abiertos,
    //   icon: ShieldAlert,
    //   description: "En proceso",
    //   accent: "text-orange-400",
    //   bg: "bg-chart-3/10",
    // },
    // {
    //   label: "Resueltos",
    //   value: metrics.resueltos,
    //   icon: CheckCircle2,
    //   description: "Finalizados",
    //   accent: "text-green-400",
    //   bg: "bg-primary/10",
    // },
  ]

  return (
    <div className="grid gap-3 grid-cols-3 lg:grid-cols-3">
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

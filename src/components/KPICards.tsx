// components/KPICards.tsx

import { Card, CardContent } from "@/components/ui/card";
import { ClipboardList, CheckCircle2, ShieldAlert } from "lucide-react";

interface MetricsData {
  total: number;
  abiertos: number;
  cerrados: number;
}

interface KPIProps {
  metrics: MetricsData;
}

export function KPICards({ metrics }: KPIProps) {
  const kpis = [
    {
      label: "Tickets generados",
      value: metrics.total,
      icon: ClipboardList,
      description: "Registrados",
      accent: "text-foreground",
      bg: "bg-secondary",
    },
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
      value: metrics.cerrados,
      icon: CheckCircle2,
      description: "Finalizados",
      accent: "text-green-400",
      bg: "bg-primary/10",
    },
  ];

  return (
    <div className="grid gap-3 grid-cols-1 md:grid-cols-3 mb-6">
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

            <div className={`text-4xl font-bold ${kpi.accent}`}>
              {kpi.value}
            </div>

            <p className="text-[16px] text-muted-foreground">
              {kpi.description}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
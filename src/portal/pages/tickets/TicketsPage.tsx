import { groupByDepartament } from "@/helpers/groupByDepartament";
import { KPICards } from "@/components/KPICards";
import { LoaderModal } from "@/components/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Ticket } from "@/interfaces/ticket.interface";
import { getTicketsAction } from "@/portal/actions/getTickets.action";
import { useEffect, useState } from "react";
import { DonutChart } from "@/components/CustomDonutChart";
import { dataParse } from "@/helpers/ticketDataParse";
import { BarChart } from "@/components/CustomBarChart";
import { RadarChart } from "@/components/CustomRadarChart";
import { HorizontalBarChart } from "@/components/HorizontalBarChart";
import { groupByAgent } from "@/helpers/groupByAgent";
import { Card } from "@/components/ui/card";
import { AgentTable } from "@/components/AgentTable";

export const TicketsPage = () => {
  const [data, setData] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number | "all">(currentYear);

  useEffect(() => {
    const loadTickets = async () => {
      const tickets = await getTicketsAction();
      const parsedTickets = tickets.map((t) => dataParse(t));
      setData(parsedTickets);
      setLoading(false);
    };
    loadTickets();
  }, []);
  const filteredData =
    selectedYear === "all" ? data : data.filter((t) => t.anio === selectedYear);
  const groupedData = groupByDepartament(
    filteredData.filter((t) => t.estado === "Abierto"),
  );
  const groupedDataByAgent = groupByAgent(
    filteredData.filter((t) => t.estado === "Abierto"),
  );
  const groupedByRegion = Object.values(
    filteredData
      .filter((t) => t.estado === "Abierto")
      .reduce(
        (acc, ticket) => {
          if (!acc[ticket.region]) {
            acc[ticket.region] = {
              region: ticket.region,
              cantidad: 0,
            };
          }
          acc[ticket.region].cantidad += 1;
          return acc;
        },
        {} as Record<string, { region: string; cantidad: number }>,
      ),
  ).sort((a, b) => a.region.localeCompare(b.region));

  const years = Array.from(
    new Set(data.map((t) => t.anio).filter(Boolean)),
  ).sort((a, b) => b - a);
  const metrics = {
    total: filteredData.length,
    abiertos: filteredData.filter((t) => t.estado === "Abierto").length,
    enProgreso: filteredData.filter((t) => t.estado === "En Progreso").length,
    resueltos: filteredData.filter((t) => t.estado === "Cerrado").length,
    pendientes: filteredData.filter((t) => t.estado === "Pendiente").length,
    atrasados: filteredData.filter((t) => t.estado === "Atrasado").length,
    respondidos: filteredData.filter((t) => t.con_respuesta === "Sí").length,
    reabiertos: filteredData.filter((t) => t.estado === "Reabierto").length,

    sgnabiertos: filteredData.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Gestión Nacional" &&
        t.estado === "Abierto",
    ).length,
    sgnresueltos: filteredData.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Gestión Nacional" &&
        t.estado === "Cerrado",
    ).length,
    sgiAbiertos: filteredData.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Infraestructura" &&
        t.estado === "Abierto",
    ).length,
    sgiResueltos: filteredData.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Infraestructura" &&
        t.estado === "Cerrado",
    ).length,

    tasaResolucion: `${(
      (filteredData.filter((t) => t.estado === "Cerrado").length /
        (filteredData.length || 1)) *
      100
    ).toFixed(2)}%`,

    tasaRespuesta: `${(
      (filteredData.filter((t) => t.con_respuesta === "Sí").length /
        (filteredData.length || 1)) *
      100
    ).toFixed(2)}%`,

    tasaAtraso: `${(
      (filteredData.filter((t) => t.estado === "Atrasado").length /
        (filteredData.length || 1)) *
      100
    ).toFixed(2)}%`,

    tiempoPromedioDias: Number(
      (
        filteredData.reduce((sum, ticket) => sum + ticket.tiempo_abierto, 0) /
        (filteredData.length || 1)
      ).toFixed(2),
    ),
  };
  const barChartData = Object.entries({
    sgn: metrics.sgnabiertos,
    sgi: metrics.sgiAbiertos,
  }).map(([subgerencia, cantidad]) => ({
    subgerencia,
    cantidad,
  }));

  return (
    <>
      .
      <div className="mb-4 w-45 bg-white p-2 rounded-md flex items-center justify-end gap-2">
        <Select
          value={selectedYear === "all" ? "all" : selectedYear.toString()}
          onValueChange={(value) =>
            setSelectedYear(value === "all" ? "all" : Number(value))
          }
        >
          <SelectTrigger className="w-45">
            <SelectValue placeholder="Selecciona un año" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">Todos los años</SelectItem>

            {years.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <KPICards metrics={metrics} />
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="mt-4 h-100 items-center col-span-2 md:col-span-2 lg:col-span-1">
          <DonutChart data={barChartData} />
        </Card>

        <Card className="mt-4 h-100 p-4 col-span-2">
          <BarChart data={groupedData} />
        </Card>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="mt-4 h-120 p-4 col-span-2 md:col-span-2 lg:col-span-1">
          <RadarChart data={groupedByRegion} />
        </Card>
        <Card className="mt-4 h-120 p-4 col-span-2">
          <HorizontalBarChart data={groupedDataByAgent} />
        </Card>
      </div>
      <div className="space-y-10">
        {groupedDataByAgent.map((agent) => (
          <AgentTable
            key={agent.agente}
            agente={agent.agente}
            tickets={agent.tickets}
          />
        ))}
      </div>
      <LoaderModal open={loading} />
    </>
  );
};

import { KPICards } from "@/components/KPICards";
import { LoaderModal } from "@/components/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DonutChart } from "@/components/CustomDonutChart";
import { BarChart } from "@/components/CustomBarChart";
import { RadarChart } from "@/components/CustomRadarChart";
import { HorizontalBarChart } from "@/components/HorizontalBarChart";
import { Card } from "@/components/ui/card";
import { AgentTable } from "@/components/AgentTable";
import { useTickets } from "@/hooks/useTickets";
import { useEffect } from "react";

export const TicketsPage = () => {
  const {
    loadingTickets,
    ticketMetrics,
    setSelectedYear,
    selectedYear,
    ticketYears,
  } = useTickets();

  useEffect(() => {
      if (ticketYears.length && selectedYear === null) {
        setSelectedYear(ticketYears[0]);
      }
    }, [ticketYears, selectedYear]);

  // const selectedMetrics = ticketMetrics.find(
  //   (t) => t.anio === selectedYear,
  // ) ?? {
  //   anio: 0,
  //   data: {
  //     total: 0,
  //     abiertos: 0,
  //     cerrados: 0,
  //     sgnAbiertos: 0,
  //     sgnResueltos: 0,
  //     sgiAbiertos: 0,
  //     sgiResueltos: 0,
  //     tiempoTotal: 0,
  //     groupedDataByDepartment: [],
  //     groupedDataByAgent: [],
  //     groupedDataByRegion: {},
  //   },
  // };
  const donutData = [
    {
      subgerencia: "Subgerencia de Gestión Nacional",
      cantidad: ticketMetrics.sgnAbiertos ?? 0,
    },
    {
      subgerencia: "Subgerencia de Infraestructura",
      cantidad: ticketMetrics.sgiAbiertos ?? 0,
    },
  ];

  const regionData = ticketMetrics.groupedDataByRegion;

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

            {ticketYears.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <KPICards metrics={ticketMetrics} />
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="mt-4 h-100 items-center col-span-2 md:col-span-2 lg:col-span-1">
          <DonutChart data={donutData} />
        </Card>

        <Card className="mt-4 h-100 p-4 col-span-2">
          <BarChart data={ticketMetrics.groupedDataByDepartment} />
        </Card>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="mt-4 h-120 p-4 col-span-2 md:col-span-2 lg:col-span-1">
          <RadarChart data={regionData} />
        </Card>
        <Card className="mt-4 h-120 p-4 col-span-2">
          <HorizontalBarChart data={ticketMetrics.groupedDataByAgent} />
        </Card>
      </div>
      <div className="space-y-10">
        {ticketMetrics.groupedDataByAgent.map((agent) => (
          <AgentTable
            key={agent.agente}
            agente={agent.agente}
            tickets={agent.tickets}
          />
        ))}
      </div>
      <LoaderModal open={loadingTickets} />
    </>
  );
};

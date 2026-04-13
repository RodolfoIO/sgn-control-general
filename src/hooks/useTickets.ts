import {
  getTicketsMetrics,
  type TicketMetrics,
} from "@/helpers/getTicketMetrics";
import { useTicketsQuery } from "@/queries/useTicketsQuery";
import { useMemo, useState } from "react";

type MetricsData = TicketMetrics["data"];

export const useTickets = () => {
  const { data = [], isLoading } = useTicketsQuery();
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number | "all">(currentYear);

  const years = useMemo(() => {
    return Array.from(new Set(data.map((t) => t.anio).filter(Boolean))).sort(
      (a, b) => b - a,
    );
  }, [data]);

  // 🔹 métricas por año (cacheadas)
  const metricsByYear = useMemo(() => {
    return getTicketsMetrics(data, years);
  }, [data, years]);
  const emptyMetrics: MetricsData = {
    total: 0,
    abiertos: 0,
    cerrados: 0,
    sgnAbiertos: 0,
    sgnResueltos: 0,
    sgiAbiertos: 0,
    sgiResueltos: 0,
    tiempoTotal: 0,
    groupedDataByDepartment: [],
    groupedDataByAgent: [],
    groupedDataByRegion: [],
  };
  const selectedMetrics = useMemo(() => {
    return (
      metricsByYear.find((m) => m.anio === selectedYear)?.data ?? emptyMetrics
    );
  }, [metricsByYear, selectedYear]);

  return {
    ticketsData: data,
    loadingTickets: isLoading,
    ticketYears: years,
    selectedYear,
    setSelectedYear,
    ticketMetrics: selectedMetrics, // 👈 ahora ya viene filtrado
    metricsByYear, // opcional si quieres gráficos comparativos
    emptyMetrics,
  };
};

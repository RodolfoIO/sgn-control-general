import { useMemo, useEffect } from "react";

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

import { useTicketStore } from "@/store/ticket.store";
import { obtenerMetricas, ticketsPorSubgerencia, ticketsPorDepartamento, ticketsPorAgente, ticketsPorTema } from "@/features/helpers/metricas";
import { obtenerAniosDisponibles, filtrarPorAnio } from "@/features/selectors/tickets.selectors";
import { useTicketsQuery } from "@/queries/useTicketsQuery";
import { ticketsAbiertosPorAgente } from "@/features/helpers/ticketsPorAgenteTabla";
import { recordAArray } from "@/features/helpers/transformaciones";

export const TicketsPage = () => {
  const { data: tickets = [], isLoading } = useTicketsQuery();

  const { anio, setAnio } = useTicketStore();

  // 📅 años disponibles
  const aniosDisponibles = useMemo(
    () => obtenerAniosDisponibles(tickets),
    [tickets]
  );

  // 🔄 setear año por defecto
  useEffect(() => {
    if (aniosDisponibles.length && anio === "todos") {
      setAnio(aniosDisponibles[0]);
    }
    // 👇 quitamos anio de dependencias
  }, [aniosDisponibles]);

  // 🎯 filtrar tickets
  const ticketsFiltrados = useMemo(
    () => filtrarPorAnio(tickets, anio),
    [tickets, anio]
  );

  // 📊 métricas base
  const metricas = useMemo(
    () => obtenerMetricas(ticketsFiltrados),
    [ticketsFiltrados]
  );

  // 📊 agrupaciones
  const dataSubgerencia = useMemo(
    () => ticketsPorSubgerencia(ticketsFiltrados),
    [ticketsFiltrados]
  );

  const dataDepartamento = useMemo(
    () => ticketsPorDepartamento(ticketsFiltrados),
    [ticketsFiltrados]
  );

  const dataAgente = useMemo(
    () => ticketsPorAgente(ticketsFiltrados),
    [ticketsFiltrados]
  );
  const dataTema = useMemo(
    () => ticketsPorTema(ticketsFiltrados),
    [ticketsFiltrados]
  );
  const radarData = useMemo(
    () => recordAArray(dataTema),
    [dataTema]
  );

  const tablaAgentes = useMemo(
    () => ticketsAbiertosPorAgente(ticketsFiltrados),
    [ticketsFiltrados]
  );

  // 🎯 transformar para charts
  const donutData = Object.entries(dataSubgerencia).map(
    ([subgerencia, cantidad]) => ({
      subgerencia,
      cantidad,
    })
  );

  const barDepartamento = Object.entries(dataDepartamento).map(
    ([departamento, cantidad]) => ({
      departamento,
      cantidad,
    })
  );

  const barAgente = Object.entries(dataAgente).map(
    ([agente, cantidad]) => ({
      agente,
      cantidad,
    })
  );

  return (
    <>
      {/* 🔽 Select de año */}
      <div className="mb-4 w-45 bg-white p-2 rounded-md flex items-center justify-end gap-2">
        <Select
          value={anio === "todos" ? "todos" : anio.toString()}
          onValueChange={(value) =>
            setAnio(value === "todos" ? "todos" : Number(value))
          }
        >
          <SelectTrigger className="w-45">
            <SelectValue placeholder="Selecciona un año" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos los años</SelectItem>

            {aniosDisponibles.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 📊 KPIs */}
      <KPICards metrics={metricas} />
      {/* 📋 Tablas */}
      <div className="space-y-10">
        {Object.entries(tablaAgentes).map(([agente, tickets]) => (
          <AgentTable
            key={agente}
            agente={agente}
            tickets={tickets}
          />
        ))}
      </div>

      {/* ⏳ Loader */}
      <LoaderModal open={isLoading} />
    </>
  );
};
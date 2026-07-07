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
import { Card } from "@/components/ui/card";
import { AgentTable } from "@/components/AgentTable";

import { useTicketStore } from "@/store/ticket.store";
import {
  obtenerAniosDisponibles,
  filtrarPorAnio,
} from "@/features/tickets/selectors/tickets.selectors";
import { useTicketsQuery } from "@/queries/useTicketsQuery";
import {
  obtenerMetricas,
  ticketsPorAgente,
  ticketsPorDepartamento,
  ticketsPorSubgerencia,
  ticketsPorTema,
} from "@/features/tickets/helpers/metricas";
import { recordAArray } from "@/features/tickets/helpers/transformaciones";
import { ticketsAbiertosPorAgente } from "@/features/tickets/helpers/ticketsPorAgenteTabla";
import { CustomChart } from "@/components/CustomChart";
import { useAuthStore } from "@/store/auth.store";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import NoPermission from "@/components/NoPermission";

export const TicketsPage = () => {
  const user = useAuthStore((state) => state.user);
  let { canView } = useGetPermissionsByPage("tickets", user);

  if (!user) canView = true;
  if (!canView) {
    return (
      <NoPermission />
    );
  }

  const { data: tickets = [], isLoading } = useTicketsQuery();

  const { anio, setAnio } = useTicketStore();

  const aniosDisponibles = useMemo(
    () => obtenerAniosDisponibles(tickets),
    [tickets],
  );

  useEffect(() => {
    if (aniosDisponibles.length && anio === "todos") {
      setAnio(aniosDisponibles[0]);
    }
  }, [aniosDisponibles]);

  //TODO: extraer lógica de filtrado, métricas y agrupaciones a un hook personalizado

  // filtrar tickets
  const ticketsFiltrados = useMemo(
    () => filtrarPorAnio(tickets, anio),
    [tickets, anio],
  );

  // métricas base
  const metricas = useMemo(
    () => obtenerMetricas(ticketsFiltrados),
    [ticketsFiltrados],
  );

  // agrupaciones
  const dataSubgerencia = useMemo(
    () => ticketsPorSubgerencia(ticketsFiltrados),
    [ticketsFiltrados],
  );

  const dataDepartamento = useMemo(
    () => ticketsPorDepartamento(ticketsFiltrados),
    [ticketsFiltrados],
  );

  const dataAgente = useMemo(
    () => ticketsPorAgente(ticketsFiltrados),
    [ticketsFiltrados],
  );
  const dataTema = useMemo(
    () => ticketsPorTema(ticketsFiltrados),
    [ticketsFiltrados],
  );
  const radarData = useMemo(() => {
    return recordAArray(dataTema).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
  }, [dataTema]);
  const tablaAgentes = useMemo(
    () => ticketsAbiertosPorAgente(ticketsFiltrados),
    [ticketsFiltrados],
  );

  // transformar para charts
  const donutData = Object.entries(dataSubgerencia).map(
    ([subgerencia, cantidad]) => ({
      subgerencia,
      cantidad,
    }),
  );

  const barDepartamento = Object.entries(dataDepartamento).map(
    ([departamento, cantidad]) => ({
      departamento,
      cantidad,
    }),
  );
  const orderedBarDepartamento = [...barDepartamento].sort(
    (a, b) => b.cantidad - a.cantidad,
  );

  const barAgente = Object.entries(dataAgente).map(([agente, cantidad]) => ({
    agente,
    cantidad,
  }));

  const orderedBarAgente = [...barAgente].sort(
    (a, b) => b.cantidad - a.cantidad,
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

      {/* KPIs */}
      <KPICards metrics={metricas} />

      {/* Gráficos */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
        <Card className="p-4 col-span-1">
          <h3 className="text-lg font-semibold mb-4">
            Tickets por Subgerencia
          </h3>
          <div className="h-64">
            <CustomChart
              type="doughnut"
              data={donutData}
              labelKey="subgerencia"
              valueKey="cantidad"
            />
          </div>
        </Card>

        <Card className="p-4 col-span-3">
          <h3 className="text-lg font-semibold mb-4">
            Tickets por Departamento
          </h3>
          <div className="h-64">
            <CustomChart
              type="bar"
              data={orderedBarDepartamento}
              labelKey="departamento"
              valueKey="cantidad"
            />
          </div>
        </Card>

        <Card className="p-4 md:col-span-2">
          <h3 className="text-lg font-semibold mb-4">Tickets por Region</h3>
          <div className="h-100">
            <CustomChart
              type="radar"
              data={radarData}
              labelKey="nombre"
              valueKey="cantidad"
              title="Tickets creados"
            />
          </div>
        </Card>

        <Card className="p-4 md:col-span-2">
          <h3 className="text-lg font-semibold mb-4">Tickets por Agente</h3>
          <div className="h-100">
            <CustomChart
              type="horizontalBar"
              data={orderedBarAgente}
              labelKey="agente"
              valueKey="cantidad"
            />
          </div>
        </Card>
      </div>

      {/* Tablas */}
      <div className="space-y-10">
        {tablaAgentes.map((grupo) => (
          <AgentTable
            key={grupo.agente}
            agente={grupo.agente}
            tickets={grupo.tickets}
          />
        ))}
      </div>

      {/* ⏳ Loader */}
      <LoaderModal open={isLoading} />
    </>
  );
};

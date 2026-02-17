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

export const TicketsPage = () => {
  const [data, setData] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number | "all">(currentYear);

  useEffect(() => {
    const loadTickets = async () => {
      const tickets = await getTicketsAction();
      setData(tickets);
      setLoading(false);
    };
    loadTickets();
  }, []);
  const filteredData =
    selectedYear === "all" ? data : data.filter((t) => t.anio === selectedYear);

  const years = Array.from(new Set(data.map((t) => t.anio))).sort(
    (a, b) => b - a,
  );
  const metrics = {
    total: filteredData.length,
    abiertos: filteredData.filter((t) => t.estado === "Abierto").length,
    enProgreso: filteredData.filter((t) => t.estado === "En Progreso").length,
    resueltos: filteredData.filter((t) => t.estado === "Cerrado").length,
    pendientes: filteredData.filter((t) => t.estado === "Pendiente").length,
    atrasados: filteredData.filter((t) => t.estado === "Atrasado").length,
    respondidos: filteredData.filter((t) => t.con_respuesta === "Sí").length,
    reabiertos: filteredData.filter((t) => t.estado === "Reabierto").length,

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

  return (
    <>
    <div 
      className="mb-4 w-45 bg-white p-2 rounded-md flex items-center justify-end gap-2"
      >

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
      <LoaderModal open={loading} />
    </>
  );
};

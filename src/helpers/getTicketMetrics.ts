import { groupByDepartment } from "./groupByDepartament";
import { groupByAgent } from "./groupByAgent";
import type { Ticket } from "@/interfaces/ticket.interface";

export interface TicketMetrics {
  anio: number;
  data: {
    total: number;
    abiertos: number;
    cerrados: number;
    sgnAbiertos: number;
    sgnResueltos: number;
    sgiAbiertos: number;
    sgiResueltos: number;
    tiempoTotal: number;

    groupedDataByDepartment: {
      departamento: string;
      cantidad: number;
    }[];

    groupedDataByAgent: {
      agente: string;
      cantidad: number;
      tickets: {
        ticket_numero: string;
        descripcion: string;
        fecha_creacion: Date;
        dias_abiertos: number;
        instalacion_deportiva: string;
      }[];
    }[];

    groupedDataByRegion: {
      region: string;
      cantidad: number;
    }[];
  };
}

// 🔹 Función principal
export function getTicketsMetrics(
  data: Ticket[],
  years: number[]
): TicketMetrics[] {
  if (!data || data.length === 0) {
    // 🔥 incluso sin data, devolvemos años vacíos
    
    return years.map((anio) => ({
      anio,
      data: {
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
      },
    }));
  }
  return years.map((anio) => {
    const tickets = data.filter(t=>t.anio === anio)
    const total = tickets.length;

    const abiertosData = tickets.filter((t) => t.estado === "Abierto");

    const abiertos = abiertosData.length;

    const cerrados = tickets.filter(
      (t) => t.estado === "Cerrado" || t.estado === "Respondido"
    ).length;

    const sgnAbiertos = tickets.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Gestión Nacional" &&
        t.estado === "Abierto"
    ).length;

    const sgnResueltos = tickets.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Gestión Nacional" &&
        t.estado === "Resuelto"
    ).length;

    const sgiAbiertos = tickets.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Infraestructura" &&
        t.estado === "Abierto"
    ).length;

    const sgiResueltos = tickets.filter(
      (t) =>
        t.subgerencia === "Subgerencia de Infraestructura" &&
        t.estado === "Resuelto"
    ).length;

    const tiempoTotal = tickets.reduce(
      (acc, t) => acc + (t.tiempo_abierto || 0),
      0
    );

    const groupedDataByDepartment = groupByDepartment(abiertosData);
    const groupedDataByAgent = groupByAgent(abiertosData);

    const regionData: {
      region: string;
      cantidad: number;
    }[] = Object.entries(
      abiertosData.reduce((acc, ticket) => {
        const region = ticket.region || "Sin región";
        acc[region] = (acc[region] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    )
      .map(([region, cantidad]) => ({ region, cantidad }))
      .sort((a, b) => {
        const matchA = a.region.match(/\d+/);
        const matchB = b.region.match(/\d+/);
    
        const numA = matchA ? Number(matchA[0]) : Infinity;
        const numB = matchB ? Number(matchB[0]) : Infinity;
    
        return numA - numB;
      });


    return {
      anio,
      data: {
        total,
        abiertos,
        cerrados,
        sgnAbiertos,
        sgnResueltos,
        sgiAbiertos,
        sgiResueltos,
        tiempoTotal,
        groupedDataByDepartment,
        groupedDataByAgent,
        groupedDataByRegion: regionData,
      },
    };
  });
}
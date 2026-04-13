import type { TicketResponse } from "@/interfaces/ticket.response";
import { calcularDiasLaborables } from "./calcLabDays";

export function ticketDataParse(data: TicketResponse[]) {
  const meses = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];
  const parsedTickets = data.map(ticket => {

    const fechaCreacion = new Date(ticket["Fecha de creación"]);
    const fechaCierre = ticket["Fecha de cierre"]
      ? new Date(ticket["Fecha de cierre"])
      : null;
  
    const diferenciaTiempo =
      ticket["Estado actual"] === "Abierto"
        ? calcularDiasLaborables(fechaCreacion, new Date())
        : calcularDiasLaborables(fechaCreacion, fechaCierre!);
  
    const infraestructura = [
      "Dirección de Mantenimiento",
      "Dirección de Servicios Regionales de Mantenimiento",
      "Subgerencia de Planificación de Proyectos de Infraestructura",
      "Subgerencia de Mantenimiento de Proyectos de Infraestructura",
    ];
  
    return {
      ticket_numero: ticket["Número de Ticket"],
      fecha_creacion: fechaCreacion,
      asunto: ticket["Asunto"].toLowerCase(),
      nombre_creador: ticket["De"],
      correo_creador: ticket["De correo electrónico"],
      prioridad: ticket["Prioridad"],
      departamento_asignado: ticket["Departamento"],
      region: ticket["Temas de ayuda"],
      estado: ticket["Estado actual"] === "Abierto" ? "Abierto" : "Cerrado",
      actualizado: new Date(ticket["Última actualización"]),
      fecha_cierre: fechaCierre,
      con_respuesta: ticket["Respondió"],
      agente_asignado: ticket["Agente asignado"],
      equipo_asignado: ticket["Equipo asignado"],
      cantidad_respuestas: ticket["Cuenta de hilos"],
      numero_reaperturas: ticket["Reabrir contador"],
      numero_adjuntos: ticket["Recuento de datos adjuntos"],
      instalacion_deportiva: ticket["Organización"],
      tiempo_abierto: diferenciaTiempo,
      anio: fechaCreacion.getFullYear(),
      mes: meses[fechaCreacion.getMonth()],
      subgerencia: infraestructura.includes(ticket["Departamento"])
        ? "Subgerencia de Infraestructura"
        : "Subgerencia de Gestión Nacional",
    };
  }

  )
  return parsedTickets;
}

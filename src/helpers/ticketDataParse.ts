import type { TicketResponse } from "@/interfaces/ticket.response";
import { calcularDiasLaborables } from "./calcLabDays";

export function dataParse(data: TicketResponse) {
  const fechaCreacion = new Date(data["Fecha de creación"]);
  const fechaCierre = data["Fecha de cierre"]
    ? new Date(data["Fecha de cierre"])
    : null;

  const diferenciaTiempo =
    data["Estado actual"] === "Abierto"
      ? calcularDiasLaborables(fechaCreacion, new Date())
      : calcularDiasLaborables(fechaCreacion, fechaCierre!);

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

  const infraestructura = [
    "Dirección de Mantenimiento",
    "Dirección de Servicios Regionales de Mantenimiento",
    "Subgerencia de Planificación de Proyectos de Infraestructura",
    "Subgerencia de Mantenimiento de Proyectos de Infraestructura",
  ];

  return {
    ticket_numero: data["Número de Ticket"],
    fecha_creacion: fechaCreacion,
    asunto: data["Asunto"].toLowerCase(),
    nombre_creador: data["De"],
    correo_creador: data["De correo electrónico"],
    prioridad: data["Prioridad"],
    departamento_asignado: data["Departamento"],
    region: data["Temas de ayuda"],
    estado: data["Estado actual"] === "Abierto" ? "Abierto" : "Cerrado",
    actualizado: new Date(data["Última actualización"]),
    fecha_cierre: fechaCierre,
    con_respuesta: data["Respondió"],
    agente_asignado: data["Agente asignado"],
    equipo_asignado: data["Equipo asignado"],
    cantidad_respuestas: data["Cuenta de hilos"],
    numero_reaperturas: data["Reabrir contador"],
    numero_adjuntos: data["Recuento de datos adjuntos"],
    instalacion_deportiva: data["Organización"],
    tiempo_abierto: diferenciaTiempo,
    anio: fechaCreacion.getFullYear(),
    mes: meses[fechaCreacion.getMonth()],
    subgerencia: infraestructura.includes(data["Departamento"])
      ? "Subgerencia de Infraestructura"
      : "Subgerencia de Gestión Nacional",
  };
}

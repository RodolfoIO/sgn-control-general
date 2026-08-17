export type EstadoTicket = "Abierto" | "Cerrado" | "Respondido";
export type Subgerencia =
  | "Subgerencia General de Infraestructura"
  | "Subgerencia de Gestión Nacional";

export interface Ticket {
  id: string;
  fechaCreacion: Date;
  asunto: string;
  de: string;
  correo: string;
  cuatrimestre: string;
  anio: number;

  departamento: string;
  temaAyuda: string;
  equipo: string | null;

  subgerencia: Subgerencia;

  estado: EstadoTicket;

  fechaActualizacion: Date;
  fechaCierre: Date | null;

  agente: string;
  organizacion: string;
  region: string;
}

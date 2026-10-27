export type DafaEstado = "ATENDIDA TOTALMENTE" | "NO FACTIBLE DE ATENDER" | "ATENDIDA PARCIALMENTE" | "EN PROCESO";
export type AbiertoAlPublico = "No" | "Si";
export type Puesto = "Secretario" | "Asistente" | "Responsable Técnico" | "Gerente" | "Presidente";
export type DafaServicio = "Albergue Deportivo de CDAG" | "Uso de Instalación Deportiva de CDAG" | "Uso de Piscina Deportiva de CDAG";
export type DafaUnidadAdministrativa = "Subgerencia de Gestion Nacional";

// DAFA publica horarios como valores HH:mm:ss. Se mantienen como string para
// aceptar todos los horarios válidos que pueda entregar el servicio.
export interface DafaRequest {
  solicitud: string;
  Estado: DafaEstado;
  Solicitante: string;
  Puesto: Puesto;
  Correo: string;
  Telefono: string;
  FADN: string;
  Evento: string;
  "Encargado evento": string;
  "Puesto encargado": string | null;
  "Telefono encargado": string;
  "Correo encargado": string;
  "Instalacion solicitada": string;
  "Area requerida": string;
  "Cantidad de atletas y personal tecnico": number;
  "Fecha inicio de evento": string;
  "Hora inicio de evento": string;
  "Fecha de montaje": string;
  "Horario de montaje": string;
  "Fecha finalizacion de evento": string;
  "Hora de finalizacion del evento": string;
  "Fecha de desmontaje": string;
  "Horario de desmontaje": string;
  "Abierto al publico": AbiertoAlPublico;
  "Aproximado de asistentes": number;
  "Informacion adicional": string;
  "Servicios adicionales": string;
  "Fecha de solicitud"?: string;
  "Fecha de respuesta"?: string;
  Servicio?: DafaServicio;
  "Unidad Administrativa"?: DafaUnidadAdministrativa;
  "Motivo NFA"?: string;
  Observaciones?: string;
  "Fecha ingreso UA"?: string;
  "Fecha proceso"?: string;
  "Fecha estado actual"?: string;
}

export interface DafaRequestAssignment extends DafaRequest {
  /** Internal numeric key used only to link to eventos.registros. */
  id: number;
  instalacion_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  fecha_solicitud?: string | null;
  fecha_respuesta?: string | null;
}

export const ATTENDED_DAFA_STATUSES: DafaEstado[] = ["ATENDIDA TOTALMENTE", "ATENDIDA PARCIALMENTE"];

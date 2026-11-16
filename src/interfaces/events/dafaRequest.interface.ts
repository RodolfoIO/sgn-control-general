export type DafaEstado =
  | "ATENDIDA TOTALMENTE"
  | "NO FACTIBLE DE ATENDER"
  | "ATENDIDA PARCIALMENTE"
  | "EN PROCESO";

export type DafaServicio =
  | "Albergue Deportivo de CDAG"
  | "Uso de Instalación Deportiva de CDAG"
  | "Uso de Piscina Deportiva de CDAG";

export type DafaUnidadAdministrativa = "Subgerencia de Gestion Nacional";

export type DafaFadn =
  | "Federación Deportiva Nacional de Levantamiento de Pesas"
  | "Federación Deportiva Nacional de Boxeo"
  | "Federación Deportiva Nacional de Tenis de Campo"
  | "Federación Deportiva Nacional de Baloncesto"
  | "Federación Deportiva Nacional de Balonmano"
  | "Asociación Deportiva Nacional de Billar"
  | "Federación Deportiva Nacional de Bádminton"
  | "Federación Deportiva Nacional de Ajedrez"
  | "Federación Deportiva Nacional de Judo"
  | "Federación Deportiva Nacional de Fútbol"
  | "Federación Deportiva Nacional de Voleibol"
  | "Federación Deportiva Nacional de Taekwondo"
  | "Federación Deportiva Nacional de Karate-Do"
  | "Federación Deportiva Nacional de Triatlón"
  | "Asociación Deportiva Nacional de Tiro con Arco"
  | "Federación Deportiva Nacional de Béisbol"
  | "Federación Deportiva Nacional de Tiro Deportivo"
  | "Federación Deportiva Nacional de Ciclismo"
  | "Asociación Deportiva Nacional de Kickboxing"
  | "Federación Deportiva Nacional de Natación"
  | "Comité Paralímpico Guatemalteco"
  | "Federación Deportiva Nacional de Patinaje"
  | "Federación Deportiva Nacional de Esgrima"
  | "Federación Deportiva Nacional de Andinismo"
  | "Federación Deportiva Nacional de Físicoculturismo"
  | "Federación Deportiva Nacional de Tenis de Mesa"
  | "Federación Deportiva Nacional de Atletismo"
  | "Federación Deportiva Nacional de Boliche"
  | "Federación Deportiva Nacional de Gimnasia"
  | "Asociación Deportiva Nacional de Rugby"
  | "Federación Deportiva Nacional de Luchas"
  | "Asociación Deportiva Nacional de Squash"
  | "Asociación Deportiva Nacional de Ráquetbol"
  | "Asociación Deportiva Nacional de Pentatlón"
  | "Federación Deportiva Nacional de Levantamiento de Potencia"
  | "Asociación Deportiva Nacional de Sóftbol";

export type DafaMotivoNfa =
  | "N/A"
  | "Otros"
  | "Falta de disponibilidad en las fechas solicitadas"
  | "La FADN informó que ya no necesita el servicio"
  | "No corresponde a la Unidad Administrativa"
  | "No cumplió los requisitos solicitado"
  | "Solicitud duplicada"
  | "Solicitud presentada fuera de tiempo";

export interface DafaRequest {
  id: number;
  solicitud: string;
  Servicio: DafaServicio;
  "Unidad Administrativa": DafaUnidadAdministrativa;
  FADN: DafaFadn;
  Solicitante: string;
  Estado: DafaEstado;
  "Motivo NFA": DafaMotivoNfa;
  Observaciones: string;
  "Fecha ingreso UA": string;
  "Fecha proceso": string;
  "Fecha estado actual": string;
}

export interface DafaRequestAssignment extends DafaRequest {
  instalacion_id: string;
  fecha_inicio: string;
  fecha_fin: string;
}

export const ATTENDED_DAFA_STATUSES: DafaEstado[] = [
  "ATENDIDA TOTALMENTE",
  "ATENDIDA PARCIALMENTE",
];

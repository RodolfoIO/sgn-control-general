export interface Sport {
  id: number;
  nombre: string;
  orden: number;
  es_activo: boolean;
}

export interface EventType {
  id: number;
  nombre: string;
  es_activo: boolean;
}

export interface EventEntityType {
  id: number;
  nombre: string;
  es_activo: boolean;
}

export type EventFacility = Facility;

export interface AuthorizedEvent {
  id: string;
  instalacion_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  hora_inicio: string;
  hora_fin: string;
  cantidad_personas: number;
  deporte_id: number;
  tipo_evento_id: number;
  tipo_entidad_id: number;
  es_internacional: boolean;
  traslape_forzado: boolean;
  nombre_evento: string;
  registrado_por: string;
  actualizado_por: string;
  creado_at: string;
  actualizado_at: string;
}

export interface AuthorizedEventInput {
  instalacion_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  hora_inicio: string;
  hora_fin: string;
  cantidad_personas: number;
  deporte_id: number;
  tipo_evento_id: number;
  tipo_entidad_id: number;
  es_internacional: boolean;
  nombre_evento: string;
}
import type { Facility } from "@/interfaces/facilities.response";

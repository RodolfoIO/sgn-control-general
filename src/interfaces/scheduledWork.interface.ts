export type ScheduledWorkArea =
  | "Subgerencia de Gestión Nacional"
  | "Subgerencia de Mantenimiento de Proyectos de Infraestructura"
  | "Subgerencia de Planificación de Proyectos de Infraestructura";

export type ScheduledWorkState = "pendiente" | "ejecucion_confirmada" | "finalizado";
export type ScheduledWorkReferenceType = "requisicion" | "vale" | "texto";

export interface ScheduledWork {
  id: string;
  instalacion_id: string;
  region: string;
  fecha_inicio: string;
  fecha_fin: string;
  descripcion: string;
  area_responsable: ScheduledWorkArea;
  supervisor_id: string | null;
  tipo_referencia: ScheduledWorkReferenceType;
  numero_referencia: string;
  estado: ScheduledWorkState;
  fecha_real_inicio: string | null;
  fecha_real_fin: string | null;
  registrado_por: string;
  registrado_nombre: string;
  actualizado_por: string;
  creado_at: string;
  actualizado_at: string;
  traslape_confirmado: boolean;
}

export interface ScheduledWorkInput {
  id: string | null;
  region: string;
  instalacion_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  descripcion: string;
  area_responsable: ScheduledWorkArea;
  supervisor_id: string | null;
  tipo_referencia: ScheduledWorkReferenceType;
  numero_referencia: string;
  estado: ScheduledWorkState;
}

export interface ScheduledWorkSupervisor {
  id: string;
  nombre: string;
  es_activo: boolean;
  creado_por: string;
  creado_at: string;
}

export interface ScheduledWorkFilters {
  facilityIds: string[];
  page: number;
  search: string;
  dateFrom: string;
  dateTo: string;
  area: ScheduledWorkArea | null;
  state: ScheduledWorkState | null;
}

export interface ScheduledWorkPage {
  records: ScheduledWork[];
  total: number;
}

export interface ScheduledWorkOverlaps {
  trabajos: Array<Pick<ScheduledWork, "id" | "descripcion" | "fecha_inicio" | "fecha_fin" | "area_responsable">>;
  eventos: Array<{
    id: string;
    nombre_evento: string;
    fecha_inicio: string;
    fecha_fin: string;
  }>;
}

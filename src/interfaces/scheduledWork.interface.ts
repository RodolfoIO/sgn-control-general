export type ScheduledWorkArea =
  | "Subgerencia de Gestión Nacional"
  | "Subgerencia de Mantenimiento de Proyectos de Infraestructura"
  | "Subgerencia de Planificación de Proyectos de Infraestructura";

export type ScheduledWorkReferenceType = "requisicion" | "vale" | "texto";
export type ScheduledWorkStatus =
  | "En espera de fecha de inicio"
  | "A la espera de inicio"
  | "Fuera de tiempo"
  | "En ejecución"
  | "Finalizado";

export interface ScheduledWork {
  id: string;
  instalacion_id: string;
  region: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  descripcion: string;
  area_responsable: ScheduledWorkArea;
  supervisor_id: string | null;
  tipo_referencia: ScheduledWorkReferenceType;
  numero_referencia: string;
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
  descripcion: string;
  area_responsable: ScheduledWorkArea;
  supervisor_id: string | null;
  tipo_referencia: ScheduledWorkReferenceType;
  numero_referencia: string;
}

export interface ScheduledWorkScheduledDatesInput {
  id: string;
  fecha_inicio: string;
  fecha_fin: string;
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
  status: ScheduledWorkStatus | null;
  today: string;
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

export interface ColaboradorPlazaDetalle {
  id: string;
  nombres: string | null;
  apellidos: string | null;
  puesto: string;
  puesto_id: string;
  plaza_jefe_id: string | null;
  es_regional: boolean;
  instalacion: string;
  instalacion_id: string;
  es_activo: boolean;
  colaborador_id: string | null;
  proximo_colaborador_id: string | null;
  proximo_nombres: string | null;
  proximo_apellidos: string | null;
  proxima_fecha_inicio: string | null;
}

export interface ColaboradorPlaza {
  id: string;
  plaza_id: string;
  colaborador_id: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  renglon_id: string;
  motivo_retiro?: string | null;
  asignado_por?: string | null;
  finalizado_por?: string | null;
  finalizado_en?: string | null;
  cancelada_por?: string | null;
  cancelada_en?: string | null;
  motivo_cancelacion?: string | null;
}

export interface PlazaDisponibleFecha {
  id: string;
  puesto: string;
  instalacion: string;
  instalacion_id: string;
  es_regional: boolean;
  es_activo: boolean;
  disponible: boolean;
  ocupante_id: string | null;
  ocupante_nombres: string | null;
  ocupante_apellidos: string | null;
  ocupante_fecha_inicio: string | null;
  proximo_ocupante_id: string | null;
  proximo_ocupante_nombres: string | null;
  proximo_ocupante_apellidos: string | null;
  proxima_fecha_inicio: string | null;
}

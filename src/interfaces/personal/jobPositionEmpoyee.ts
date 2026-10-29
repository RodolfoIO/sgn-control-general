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
}

export interface ColaboradorPlaza {
  id: string;
  plaza_id: string;
  colaborador_id: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  renglon_id: string;
  motivo_retiro?: string | null;
}

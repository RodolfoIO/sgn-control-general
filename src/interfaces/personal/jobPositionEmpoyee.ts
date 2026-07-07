export interface ColaboradorPlazaDetalle {
  id: string;
  nombres: string;
  apellidos: string;
  puesto: string;
  instalacion: string;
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
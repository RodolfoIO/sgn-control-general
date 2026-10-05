export interface DailyAdmission {
  id: string;
  instalacion_id: string;
  fecha: string;
  hombres: number;
  mujeres: number;
  registrado_por: string;
  actualizado_por: string;
  creado_at: string;
  actualizado_at: string;
  registrado_nombre?: string;
  actualizado_nombre?: string;
}

export interface AdmissionsFacility {
  id: string;
  nombre_instalacion: string;
  region: string | null;
}

export interface MonthlyAdmissionRecord extends DailyAdmission {
  nombre_instalacion: string;
  region: string | null;
}

export interface DailyAdmissionInput {
  instalacion_id: string;
  fecha: string;
  hombres: number;
  mujeres: number;
}

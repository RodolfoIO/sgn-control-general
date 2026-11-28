export type EstadoCivil =
  | "soltero"
  | "casado"
  | "divorciado"
  | "viudo"
  | "unido";

export interface HijosColaborador {
  id:string;
  nombres:string;
  apellidos:string;
  es_femenino: boolean;
  fecha_nacimiento: string;
}

export interface ContactoEmergencia {
  id: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  correo: string;
  direccion: string;
  municipio: string;
  departamento: string;
  parentesco: string;
}

export interface Education {
  id: string;
  nivel_academico: string;
  titulo: string;
  establecimiento: string;
  fecha_inicio: string;
  fecha_fin: string;
}

export interface Contacto {
  id: string;
  direccion: string;
  municipio: string;
  departamento: string;
  telefono_personal: string;
  telefono_institucional: string;
  correo_personal: string;
  correo_institucional: string;
}

export interface HistorialPlazasColaborador {
  id: string;
  plaza_id: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  puesto: string;
  instalacion: string;
  instalacion_id: string;
  renglon: string;
  estado: "vigente" | "programada" | "finalizada" | "anulada";
  motivo_retiro: string | null;
  motivo_cancelacion: string | null;
  asignado_por: string | null;
  asignado_por_nombre: string | null;
  asignado_en: string;
  finalizado_por: string | null;
  finalizado_por_nombre: string | null;
  finalizado_en: string | null;
  cancelada_por: string | null;
  cancelada_por_nombre: string | null;
  cancelada_en: string | null;
  corregido_en: string | null;
  motivo_correccion: string | null;
}

export interface AsignacionProgramada {
  id: string;
  plaza_id: string;
  puesto: string;
  instalacion: string;
  instalacion_id: string;
  renglon: string;
  fecha_inicio: string;
  es_regional: boolean;
}

export interface Collaborator {
  id: string;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  lugar_nacimiento: string;
  estado_civil: EstadoCivil;
  es_femenino: boolean;
  dpi: string;
  nit: string;
  es_activo: boolean;
  puesto: string;
  instalacion: string;
  instalacion_id: string;
  colaborador_plaza_id: string;
  es_regional: boolean;
  renglon: string;
  contacto: Contacto;
  contactos_emergencia: ContactoEmergencia[];
  informacion_academica: Education[];
  historial_plazas: HistorialPlazasColaborador[];
  hijos_colaborador: HijosColaborador[];
  fecha_baja_programada: string | null;
  baja_registrada_por: string | null;
  baja_registrada_por_nombre: string | null;
  baja_registrada_en: string | null;
  motivo_baja: string | null;
  asignacion_programada: AsignacionProgramada | null;
}

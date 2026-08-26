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
  fecha_fin: string;
  puesto: string;
  instalacion: string;
  instalacion_id: string;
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
}

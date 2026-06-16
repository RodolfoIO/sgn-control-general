export type EstadoCivil =
  | "soltero"
  | "casado"
  | "divorciado"
  | "viudo"
  | "unido";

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

export interface Collaborator {
  id: string;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  es_femenino: boolean;
  lugar_nacimiento: string;
  dpi: string;
  nit: string;
  es_activo: boolean;
  estado_civil: EstadoCivil;
  contacto: Contacto;
  fecha_inicio: Date;
  puesto: string;
  instalacion: string;
  contactos_emergencia: ContactoEmergencia[];
  informacion_academica: Education[];
}

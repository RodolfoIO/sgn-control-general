export type EstadoCivil =
  | 'soltero'
  | 'casado'
  | 'divorciado'
  | 'viudo'
  | 'unido';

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
    contacto: Contacto;
    es_activo: boolean;
    estado_civil: EstadoCivil;
    fecha_inicio: string;
    puesto: string;
    instalacion: string;
    instalacion_id: string;
    contactos_emergencia: ContactoEmergencia[];
  }
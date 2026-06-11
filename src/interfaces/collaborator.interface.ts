export type EstadoCivil =
  | 'soltero'
  | 'casado'
  | 'divorciado'
  | 'viudo'
  | 'unido';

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
    contacto_id: string;
    direccion: string;
    municipio: string;
    departamento: string;
    telefono_personal: string;
    telefono_institucional: string;
    correo_personal: string;
    correo_institucional: string;
    fecha_inicio: string;
    puesto: string;
    instalacion: string;
  }
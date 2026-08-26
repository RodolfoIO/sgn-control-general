export interface PersonalDirectoryResponse {
  id: string;
  nombres: string;
  apellidos: string;
  es_activo: boolean;
  puesto: string | null;
  instalacion: string | null;
  telefono_institucional: string | null;
  telefono_personal: string | null;
  correo_institucional: string | null;
  correo_personal: string | null;
}

export interface PersonalDirectoryEntry {
  id: string;
  nombre: string;
  puesto: string | null;
  instalacion: string | null;
  telefono: string | null;
  correo: string | null;
}

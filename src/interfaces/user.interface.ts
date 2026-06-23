export interface User {
  id: string;
  nombres: string;
  apellidos: string;
  correo: string;
  colaborador_id: string;
  instalacion: string;
  region: string;
  es_regional: boolean;
  avatar?: string;
}
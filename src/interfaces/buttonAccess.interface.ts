export interface Acceso {
  id: string;
  nombre: string;
  enlace: string;
  coordinacion: string;
  etiquetas: string[] | null;
  roles_autorizados: string[] | null;
  areas_autorizadas: string[] | null;
}
  
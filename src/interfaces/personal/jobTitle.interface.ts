export interface JobTitle {
  id: string;
  created_at: string;
  nombre: string;
  es_administrativo: boolean;
  es_activo: boolean;
}

export type NewJobTitle = Pick<JobTitle, "nombre" | "es_administrativo">;

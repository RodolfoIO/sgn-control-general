export interface JobPosition {
    id: string;
    puesto_id: string;
    instalacion_id: string;
    es_regional: boolean;
    plaza_jefe_id: string | null;
    es_activo: boolean;
  }

export type JobPositionUpdate = Pick<
  JobPosition,
  "puesto_id" | "es_regional" | "plaza_jefe_id"
>;

  export interface Renglon {
    id: string;
    renglon: string;
  }

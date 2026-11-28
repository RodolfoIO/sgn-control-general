export type EstadoRegistro = "OK" | "FALTA_INFO" | "SIN_DATOS" | "ESCALAR" | "RECHAZADO" | "ERROR";

export type FiltroValoracion = "util" | "no_util" | "sin";

export interface FiltrosBitacora {
  /** Fechas locales `AAAA-MM-DD`, ambas inclusivas; vacías = sin límite. */
  desde: string;
  hasta: string;
  estado: EstadoRegistro | "";
  texto: string;
  valoracion: FiltroValoracion | "";
}

export interface ResumenBitacora {
  total: number;
  utiles: number;
  noUtiles: number;
  p50Ms: number | null;
  p95Ms: number | null;
  tokensEntrada: number;
  tokensSalida: number;
  usdEstimado: number | null;
  porEstado: Partial<Record<EstadoRegistro, number>>;
}

export interface ConsultaRegistrada {
  traceId: string;
  inicio: Date;
  duracionMs: number;
  usuario: string;
  correo: string | null;
  pregunta: string;
  estado: EstadoRegistro | null;
  pasos: number;
  tokensEntrada: number;
  tokensSalida: number;
  /** El proveedor falso no mide la calidad del modelo: la vista debe advertirlo. */
  esSimulada: boolean;
  util: boolean | null;
  comentario: string | null;
}

export interface ListadoBitacora {
  resumen: ResumenBitacora;
  consultas: ConsultaRegistrada[];
}

export interface SqlRegistrado {
  sql: string;
  filas: number | null;
}

export interface PasoRegistrado {
  id: number;
  agente: string;
  proveedor: string;
  modelo: string | null;
  duracionMs: number | null;
  estado: EstadoRegistro | null;
  entrada: string | null;
  salida: string | null;
  consulta: SqlRegistrado | null;
  /** El verificador de cifras registra `OK` como paso ejecutado aunque rechace las cifras. */
  cifrasRechazadas: boolean;
  tokensEntrada: number | null;
  tokensSalida: number | null;
  error: string | null;
}

export interface DetalleBitacora {
  pasos: PasoRegistrado[];
  /** Texto que se le devolvió a la persona, si algún paso lo dejó registrado. */
  respuesta: string | null;
  /** Qué faltó o por qué se cortó, cuando quedó registrado. */
  motivo: string | null;
}

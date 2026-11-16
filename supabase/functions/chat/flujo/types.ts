import type {
  BitacoraEjecucion,
  Dominio,
  EstadoAgente,
  EstadoChat,
  HistorialItem,
  RpcEjecutarConsultaResponse,
} from "../contract.ts";
import type { LLMProvider } from "../providers/types.ts";

export type NombreNodo =
  | "comunicacion_entrada"
  | "orquestador"
  | "dominios"
  | "analista"
  | "verificador"
  | "comunicacion_salida";

export interface PlanFlujo {
  dominios: Dominio[];
  requiere_analisis: boolean;
}

export interface ResultadoDominio {
  dominio: Dominio;
  estado: EstadoAgente;
  sql: string;
  vistas: string[];
  filas: RpcEjecutarConsultaResponse;
  mensaje: string;
  faltante: string | null;
}

export interface AnalisisFlujo {
  respuesta: string;
  cifras_usadas: number[];
}

export interface EstadoFlujo {
  trace_id: string;
  pregunta: string;
  historial: HistorialItem[];
  estado: EstadoChat;
  faltante: string | null;
  plan: PlanFlujo | null;
  resultados: ResultadoDominio[];
  analisis: AnalisisFlujo | null;
  respuesta: string | null;
  intentos: Partial<Record<NombreNodo, number>>;
}

export interface ClienteRPC {
  ejecutar(
    dominio: Dominio,
    sql: string,
  ): Promise<RpcEjecutarConsultaResponse>;
}

export interface Registrador {
  registrar(fila: BitacoraEjecucion): Promise<void>;
}

export interface ConfigAgentes {
  maxPasos: number;
  maxFilas: number;
  timeoutMs: number;
}

export interface ContextoNodo {
  llm: LLMProvider;
  rpc: ClienteRPC;
  bitacora: Registrador;
  config: ConfigAgentes;
}

export type Nodo = (
  estado: Readonly<EstadoFlujo>,
  ctx: ContextoNodo,
) => Promise<Partial<EstadoFlujo>>;

export type Transicion = (
  estado: Readonly<EstadoFlujo>,
) => NombreNodo | "fin";

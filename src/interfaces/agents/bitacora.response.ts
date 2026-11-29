// Forma que devuelven las RPC `agentes_bitacora_consultas` y `agentes_bitacora_detalle`.

export interface BitacoraResumenResponse {
  total: number;
  utiles: number;
  no_utiles: number;
  p50_ms: number | null;
  p95_ms: number | null;
  tokens_entrada: number;
  tokens_salida: number;
  usd_estimado: number | null;
  por_estado: Record<string, number>;
}

export interface BitacoraConsultaResponse {
  trace_id: string;
  inicio: string;
  duracion_ms: number;
  usuario_nombre: string | null;
  usuario_correo: string | null;
  pregunta: string | null;
  estado: string | null;
  pasos: number;
  tokens_entrada: number;
  tokens_salida: number;
  proveedores: string[];
  util: boolean | null;
  comentario: string | null;
  valoraciones: number | null;
}

export interface BitacoraListadoResponse {
  resumen: BitacoraResumenResponse;
  consultas: BitacoraConsultaResponse[];
}

export interface BitacoraPasoResponse {
  id: number;
  agente: string;
  proveedor: string;
  modelo: string | null;
  esfuerzo: string | null;
  inicio: string;
  duracion_ms: number | null;
  estado: string | null;
  entrada: string | null;
  salida: string | null;
  herramientas: unknown;
  tokens_entrada: number | null;
  tokens_cache: number | null;
  tokens_salida: number | null;
  tokens_razonamiento: number | null;
  error: string | null;
}

import type {
  ConsultaRegistrada,
  DetalleBitacora,
  EstadoRegistro,
  ListadoBitacora,
  PasoRegistrado,
  SqlRegistrado,
} from "@/interfaces/agents/bitacora.interface";
import type {
  BitacoraConsultaResponse,
  BitacoraListadoResponse,
  BitacoraPasoResponse,
} from "@/interfaces/agents/bitacora.response";

const mapConsulta = (fila: BitacoraConsultaResponse): ConsultaRegistrada => ({
  traceId: fila.trace_id,
  inicio: new Date(fila.inicio),
  duracionMs: fila.duracion_ms,
  usuario: fila.usuario_nombre || fila.usuario_correo || "Usuario sin perfil",
  correo: fila.usuario_correo,
  pregunta: fila.pregunta ?? "(sin pregunta registrada)",
  estado: fila.estado as EstadoRegistro | null,
  pasos: fila.pasos,
  tokensEntrada: fila.tokens_entrada,
  tokensSalida: fila.tokens_salida,
  esSimulada: fila.proveedores.includes("fake"),
  util: fila.util,
  comentario: fila.comentario,
});

export const mapListado = ({ resumen, consultas }: BitacoraListadoResponse): ListadoBitacora => ({
  resumen: {
    total: resumen.total,
    utiles: resumen.utiles,
    noUtiles: resumen.no_utiles,
    p50Ms: resumen.p50_ms,
    p95Ms: resumen.p95_ms,
    tokensEntrada: resumen.tokens_entrada,
    tokensSalida: resumen.tokens_salida,
    usdEstimado: resumen.usd_estimado,
    porEstado: resumen.por_estado,
  },
  consultas: consultas.map(mapConsulta),
});

/** `salida` es JSON recortado: puede no poder interpretarse. */
const leerObjeto = (texto: string | null): Record<string, unknown> | null => {
  if (!texto) return null;
  try {
    const valor: unknown = JSON.parse(texto);
    return valor !== null && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

const leerSql = (herramientas: unknown): SqlRegistrado | null => {
  if (herramientas === null || typeof herramientas !== "object") return null;
  const { sql, filas } = herramientas as { sql?: unknown; filas?: unknown };
  if (typeof sql !== "string" || !sql) return null;
  return { sql, filas: typeof filas === "number" ? filas : null };
};

const mapPaso = (fila: BitacoraPasoResponse): PasoRegistrado => ({
  id: fila.id,
  agente: fila.agente,
  proveedor: fila.proveedor,
  modelo: fila.modelo,
  duracionMs: fila.duracion_ms,
  estado: fila.estado as EstadoRegistro | null,
  entrada: fila.entrada,
  salida: fila.salida,
  consulta: leerSql(fila.herramientas),
  cifrasRechazadas:
    (leerObjeto(fila.salida)?.verificacion as { ok?: unknown } | undefined)?.ok === false,
  tokensEntrada: fila.tokens_entrada,
  tokensSalida: fila.tokens_salida,
  error: fila.error,
});

export const mapDetalle = (filas: BitacoraPasoResponse[]): DetalleBitacora => {
  const salidas = filas.map((fila) => leerObjeto(fila.salida)).reverse();
  const ultimoTexto = (campo: string) => {
    const valor = salidas.find((salida) => typeof salida?.[campo] === "string")?.[campo];
    return typeof valor === "string" ? valor : null;
  };
  return {
    pasos: filas.map(mapPaso),
    respuesta: ultimoTexto("respuesta"),
    motivo: ultimoTexto("motivo") ?? ultimoTexto("faltante"),
  };
};

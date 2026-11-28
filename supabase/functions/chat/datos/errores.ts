// Errores tipados de la RPC de consulta (tarea F4-B3). Los usan el cliente real y el falso.
//
// PROVISIONAL(F4-A3): el mapeo depende de cómo Rodolfo implemente
// `public.agentes_ejecutar_consulta` (D-007): qué SQLSTATE lanza al rechazar SQL, el
// `statement_timeout` y si usa `raise exception` con códigos propios.

export type TipoErrorConsulta =
  /** `statement_timeout` en la base (57014) o tiempo máximo del cliente. */
  | "timeout"
  /** Sin permiso sobre el dominio o las vistas (42501, HTTP 401/403). */
  | "permiso"
  /** SQL rechazado por la RPC: sintaxis, objeto inexistente, escritura en solo lectura. */
  | "sql_invalido"
  /** Dominio fuera del catálogo (se rechaza antes de llamar a la base). */
  | "dominio_invalido"
  /** La base no tiene configurado el timeout de la RPC (`TIMEOUT_NO_CONFIGURADO:`): error de despliegue. */
  | "timeout_no_configurado"
  /** La RPC no existe todavía o PostgREST no la ve (PGRST202). */
  | "no_disponible"
  /** La RPC respondió algo que no es un arreglo de filas. */
  | "respuesta_invalida"
  /** Falla de red hacia PostgREST. */
  | "red"
  | "desconocido";

export class ErrorConsulta extends Error {
  constructor(
    readonly tipo: TipoErrorConsulta,
    mensaje: string,
    readonly detalle: { codigo?: string; status?: number } = {},
  ) {
    super(mensaje);
    this.name = "ErrorConsulta";
  }
}

const POR_CODIGO: Record<string, TipoErrorConsulta> = {
  "57014": "timeout", // query_canceled (statement_timeout)
  "42501": "permiso", // insufficient_privilege
  "42601": "sql_invalido", // syntax_error
  "42P01": "sql_invalido", // undefined_table
  "42703": "sql_invalido", // undefined_column
  "42883": "sql_invalido", // undefined_function
  "42803": "sql_invalido", // grouping_error
  "22P02": "sql_invalido", // invalid_text_representation
  "25006": "sql_invalido", // read_only_sql_transaction (intento de escritura)
  "P0001": "sql_invalido", // raise_exception (validación dentro de la RPC); ver PREFIJOS_P0001
  "0A000": "sql_invalido", // feature_not_supported (CTE que escribe)
  "PGRST202": "no_disponible", // función no encontrada en la caché de esquema
};

/**
 * La RPC real lanza P0001 con un prefijo en el mensaje (F4-A3): `DOMINIO_INVALIDO:`,
 * `SQL_RECHAZADO:` o `TIMEOUT_NO_CONFIGURADO:`. El prefijo distingue lo que el código puede
 * corregir (SQL rechazado) de lo que es un error de despliegue o de contrato.
 */
const PREFIJOS_P0001: readonly [RegExp, TipoErrorConsulta][] = [
  [/^\s*DOMINIO_INVALIDO:/, "dominio_invalido"],
  [/^\s*TIMEOUT_NO_CONFIGURADO:/, "timeout_no_configurado"],
  [/^\s*SQL_RECHAZADO:/, "sql_invalido"],
];

/** Clasifica un error de PostgREST/supabase-js. */
export function clasificarError(
  e: { code?: string | null; message?: string | null },
  status?: number,
): TipoErrorConsulta {
  const codigo = e.code ?? "";
  if (codigo === "P0001") {
    const porPrefijo = PREFIJOS_P0001.find(([re]) => re.test(e.message ?? ""));
    if (porPrefijo) return porPrefijo[1];
  }
  if (codigo in POR_CODIGO) return POR_CODIGO[codigo];
  const mensaje = e.message ?? "";
  if (/AbortError|aborted|timeout/i.test(mensaje)) return "timeout";
  if (status === 401 || status === 403) return "permiso";
  if (/fetch failed|NetworkError|ECONNREFUSED|Failed to fetch/i.test(mensaje)) return "red";
  return "desconocido";
}

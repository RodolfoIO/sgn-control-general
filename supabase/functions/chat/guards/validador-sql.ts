// Validador de SQL generado por los agentes de dominio (tarea F4-B1, [núcleo]).
// Fuente: docs/agentes/arquitectura/04-gobernanza-y-seguridad.md#seguridad-del-sql
//
// Es la PRIMERA de tres capas (validador -> RPC de solo lectura -> vistas con RLS). Su
// trabajo es rechazar todo lo que no sea "un SELECT de solo lectura sobre las vistas del
// dominio", con un motivo que el agente pueda usar para corregirse, y garantizar un
// LIMIT. No sustituye a las otras capas: si algo se le escapa, la RPC y los permisos de
// la base deben frenarlo.
//
// Principios de diseño:
// 1. Se usa el parser REAL de PostgreSQL (libpg-query, el código C de Postgres compilado
//    a WASM). Así no hay diferencias entre lo que "cree" el validador y lo que ejecutará
//    la base (comentarios, $$ ... $$, comillas, unicode se interpretan igual).
// 2. Lista blanca en todo: tipos de nodo del AST, relaciones, funciones, tipos de dato.
//    Lo desconocido se rechaza. Una construcción nueva de Postgres no abre un hueco: cae
//    en CONSTRUCCION_NO_PERMITIDA hasta que alguien la permita a propósito.
// 3. Se recorre el AST completo (subconsultas en SELECT/FROM/WHERE/HAVING/JOIN, UNION,
//    LATERAL, CTE), sin confiar en el texto.
// 4. El SQL devuelto es el texto original recortado (sin `;` ni comentarios al inicio y al
//    final) con, como mucho, el valor del LIMIT reemplazado o un LIMIT añadido al final.
//    Ese texto final se vuelve a analizar y validar antes de devolverlo.

import { loadModule, parseSync, scanSync } from "libpg-query";

// El parser es WASM: se carga una sola vez al importar el módulo (≈ 5–15 ms) para que
// `validarSql` pueda ser síncrona. La variante "lowmem-32" ocupa ≈ 36 MB frente a ≈ 138 MB
// de la normal, que no cabe junto con openai/supabase-js en el límite de 150 MB del
// worker (ver docs/agentes/spike-deno.md).
await loadModule();

// ---------------------------------------------------------------------------
// Tipos públicos
// ---------------------------------------------------------------------------

export interface OpcionesValidador {
  /** Relaciones permitidas, calificadas y en minúsculas: `agentes.inventario_bienes`. */
  vistasPermitidas: readonly string[];
  /** Máximo de filas. Se añade `LIMIT limiteFilas` o se reduce un LIMIT mayor. */
  limiteFilas: number;
  /**
   * Funciones permitidas (sin esquema). Si se pasa, SUSTITUYE a
   * FUNCIONES_PERMITIDAS_POR_DEFECTO (no la amplía), para que la lista efectiva sea
   * siempre explícita.
   */
  funcionesPermitidas?: readonly string[];
  /** Longitud máxima del SQL en caracteres. Por defecto LONGITUD_MAXIMA_POR_DEFECTO. */
  longitudMaxima?: number;
}

export type CodigoRechazo =
  | "VACIO"
  | "DEMASIADO_LARGO"
  | "ERROR_SINTAXIS"
  | "VARIAS_SENTENCIAS"
  | "NO_ES_SELECT"
  | "ESCRITURA"
  | "TABLA_NO_PERMITIDA"
  | "TABLA_SIN_ESQUEMA"
  | "ESQUEMA_PROHIBIDO"
  | "FUNCION_NO_PERMITIDA"
  | "TIPO_NO_PERMITIDO"
  | "BLOQUEO_FILAS"
  | "CONSTRUCCION_NO_PERMITIDA"
  | "LIMITE_NO_VALIDO"
  | "DEMASIADO_COMPLEJO"
  | "ERROR_INTERNO";

export type ResultadoValidacion =
  | { ok: true; sql: string; vistas: string[] }
  | { ok: false; codigo: CodigoRechazo; detalle: string };

export const LONGITUD_MAXIMA_POR_DEFECTO = 8_000;

/** Profundidad máxima del AST; protege la recursión del recorrido. */
const PROFUNDIDAD_MAXIMA = 250;

/**
 * Funciones de solo lectura sin efectos fuera de la consulta: agregados, ventana, fechas,
 * texto y matemáticas. `coalesce`, `nullif`, `greatest`, `least` y `case` no son
 * llamadas a función en el AST (tienen nodo propio) y se permiten siempre.
 */
export const FUNCIONES_PERMITIDAS_POR_DEFECTO: readonly string[] = [
  // Agregados
  "count",
  "sum",
  "avg",
  "min",
  "max",
  "string_agg",
  "array_agg",
  "bool_and",
  "bool_or",
  "every",
  "stddev",
  "stddev_pop",
  "stddev_samp",
  "variance",
  "var_pop",
  "var_samp",
  "percentile_cont",
  "percentile_disc",
  "mode",
  // Ventana
  "row_number",
  "rank",
  "dense_rank",
  "percent_rank",
  "cume_dist",
  "ntile",
  "lag",
  "lead",
  "first_value",
  "last_value",
  "nth_value",
  // Fechas
  "now",
  "date_trunc",
  "date_part",
  "extract",
  "age",
  "make_date",
  "make_time",
  "make_timestamp",
  "make_interval",
  "to_char",
  "to_date",
  "to_timestamp",
  "to_number",
  "date_bin",
  "justify_days",
  "justify_hours",
  "justify_interval",
  "isfinite",
  // Texto
  "lower",
  "upper",
  "initcap",
  "length",
  "char_length",
  "character_length",
  "trim",
  "btrim",
  "ltrim",
  "rtrim",
  "substring",
  "substr",
  "left",
  "right",
  "position",
  "strpos",
  "split_part",
  "starts_with",
  "reverse",
  "translate",
  // Matemáticas
  "abs",
  "round",
  "ceil",
  "ceiling",
  "floor",
  "trunc",
  "mod",
  "power",
  "sqrt",
  "sign",
  "div",
  // Arreglos
  "unnest",
  "array_length",
  "cardinality",
];

/** Tipos de dato permitidos en `::tipo` / `CAST(... AS tipo)` (nombre interno o común). */
const TIPOS_PERMITIDOS: ReadonlySet<string> = new Set([
  "int2",
  "int4",
  "int8",
  "smallint",
  "integer",
  "int",
  "bigint",
  "numeric",
  "decimal",
  "float4",
  "float8",
  "real",
  "text",
  "varchar",
  "bpchar",
  "char",
  "date",
  "time",
  "timetz",
  "timestamp",
  "timestamptz",
  "interval",
  "bool",
  "boolean",
  "uuid",
]);

/** Variables SQL sin paréntesis permitidas (CURRENT_DATE, etc.). Las de usuario/rol no. */
const VALORES_SQL_PERMITIDOS: ReadonlySet<string> = new Set([
  "SVFOP_CURRENT_DATE",
  "SVFOP_CURRENT_TIME",
  "SVFOP_CURRENT_TIME_N",
  "SVFOP_CURRENT_TIMESTAMP",
  "SVFOP_CURRENT_TIMESTAMP_N",
  "SVFOP_LOCALTIME",
  "SVFOP_LOCALTIME_N",
  "SVFOP_LOCALTIMESTAMP",
  "SVFOP_LOCALTIMESTAMP_N",
]);

/**
 * Nodos del AST que se permiten y se recorren de forma genérica (todos sus campos). Los
 * que necesitan una comprobación propia se tratan en `visitarNodo` antes de llegar aquí.
 */
const NODOS_GENERICOS: ReadonlySet<string> = new Set([
  "ResTarget",
  "A_Star",
  "A_Const",
  "String",
  "Integer",
  "Float",
  "Boolean",
  "BitString",
  "BoolExpr",
  "BooleanTest",
  "NullTest",

  "CaseExpr",
  "CaseWhen",
  "CoalesceExpr",
  "MinMaxExpr",
  "A_ArrayExpr",
  "A_Indices",
  "RowExpr",
  "List",
  "SortBy",
  "WindowDef",
  "JoinExpr",
  "RangeSubselect",
  "RangeFunction",
  "ColumnDef",
  "GroupingSet",
  "GroupingFunc",
  "CollateClause",
  "NamedArgExpr",
]);

/** Sentencias de escritura (también cuentan dentro de un CTE). */
const SENTENCIAS_ESCRITURA: ReadonlySet<string> = new Set([
  "InsertStmt",
  "UpdateStmt",
  "DeleteStmt",
  "MergeStmt",
]);

/**
 * Nombres que, usados como "columna", Postgres puede interpretar como llamada a función
 * (notación de atributo: `(x).pg_sleep` equivale a `pg_sleep(x)`). Ver sección 3 de la
 * explicación F4-B1. Ninguna columna de las vistas `agentes.*` debe llamarse así.
 */
const PATRON_FUNCION_PELIGROSA =
  /^(pg_|lo_|dblink|set_config$|current_setting$|query_to_xml|table_to_xml|cursor_to_xml|database_to_xml|schema_to_xml|xpath|txid_|binary_upgrade)/;

// ---------------------------------------------------------------------------
// Recorrido del AST
// ---------------------------------------------------------------------------

/** Rechazo interno; se convierte en `{ ok: false }` en la frontera pública. */
class Rechazo extends Error {
  constructor(readonly codigo: CodigoRechazo, detalle: string) {
    super(detalle);
  }
}

// El JSON del AST es heterogéneo (decenas de tipos de nodo); se recorre como datos.
type Json = unknown;
type Objeto = Record<string, Json>;

const esObjeto = (v: Json): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);

/** Nombres de CTE visibles en el punto actual del recorrido. */
type Alcance = ReadonlySet<string>;

class Recorrido {
  readonly vistas = new Set<string>();
  private readonly esquemasPermitidos: ReadonlySet<string>;

  constructor(
    private readonly vistasPermitidas: ReadonlySet<string>,
    private readonly funciones: ReadonlySet<string>,
  ) {
    this.esquemasPermitidos = new Set([...vistasPermitidas].map((v) => v.split(".")[0]));
  }

  /**
   * Un valor cualquiera del AST. Los nodos vienen "envueltos" (`{ "TipoNodo": {...} }`);
   * algunos campos tipados de forma concreta vienen sin envolver (p. ej. `larg`/`rarg`
   * de SelectStmt, `typeName`, `over`, `alias`), y se reconocen por el nombre del campo.
   */
  visitarValor(valor: Json, alcance: Alcance, campo: string, profundidad: number): void {
    if (profundidad > PROFUNDIDAD_MAXIMA) {
      throw new Rechazo("DEMASIADO_COMPLEJO", "La consulta está demasiado anidada.");
    }
    if (Array.isArray(valor)) {
      for (const v of valor) this.visitarValor(v, alcance, campo, profundidad + 1);
      return;
    }
    if (!esObjeto(valor)) return; // número, texto, booleano: datos sin riesgo
    const claves = Object.keys(valor);
    if (claves.length === 0) return; // marcador vacío (p. ej. en RangeFunction)
    if (claves.length === 1 && /^[A-Z]/.test(claves[0])) {
      this.visitarNodo(claves[0], valor[claves[0]], alcance, profundidad + 1);
      return;
    }
    // Estructura sin envolver: se decide por el nombre del campo.
    if (campo === "larg" || campo === "rarg") {
      this.visitarSelect(valor, alcance, profundidad + 1);
      return;
    }
    if (campo === "typeName") this.comprobarTipo(valor);
    this.visitarCampos(valor, alcance, profundidad + 1);
  }

  private visitarCampos(
    cuerpo: Objeto,
    alcance: Alcance,
    profundidad: number,
    omitir: readonly string[] = [],
  ): void {
    for (const [campo, v] of Object.entries(cuerpo)) {
      if (!omitir.includes(campo)) this.visitarValor(v, alcance, campo, profundidad);
    }
  }

  visitarNodo(tipo: string, cuerpo: Json, alcance: Alcance, profundidad: number): void {
    const c = esObjeto(cuerpo) ? cuerpo : {};
    switch (tipo) {
      case "SelectStmt":
        return this.visitarSelect(c, alcance, profundidad);
      case "RangeVar":
        return this.comprobarRelacion(c, alcance);
      case "FuncCall":
        this.comprobarFuncion(c);
        return this.visitarCampos(c, alcance, profundidad, ["funcname"]);
      case "ColumnRef":
        this.comprobarNombresCampo(c.fields);
        return;
      case "A_Indirection":
        this.comprobarNombresCampo(c.indirection);
        return this.visitarCampos(c, alcance, profundidad);
      case "A_Expr":
        // Operadores calificados (`OPERATOR(esquema.op)`) podrían apuntar a funciones
        // definidas fuera de pg_catalog.
        if (Array.isArray(c.name) && c.name.length > 1) {
          throw new Rechazo("FUNCION_NO_PERMITIDA", "No se permiten operadores calificados.");
        }
        // `||` queda fuera igual que en la RPC (D-025): amplifica memoria con CTE encadenados.
        if (
          Array.isArray(c.name) &&
          c.name.some((n) => esObjeto(n) && esObjeto(n.String) && n.String.sval === "||")
        ) {
          throw new Rechazo(
            "FUNCION_NO_PERMITIDA",
            "No se permite el operador de concatenación ||.",
          );
        }
        return this.visitarCampos(c, alcance, profundidad, ["name"]);
      case "SubLink":
        // `x OPERATOR(esquema.op) ANY (select ...)`: mismo riesgo que en A_Expr.
        if (Array.isArray(c.operName) && c.operName.length > 1) {
          throw new Rechazo("FUNCION_NO_PERMITIDA", "No se permiten operadores calificados.");
        }
        return this.visitarCampos(c, alcance, profundidad, ["operName"]);
      case "TypeCast":
        return this.visitarCampos(c, alcance, profundidad); // typeName se revisa en visitarValor
      case "SQLValueFunction":
        if (!VALORES_SQL_PERMITIDOS.has(String(c.op))) {
          throw new Rechazo(
            "FUNCION_NO_PERMITIDA",
            `Variable SQL no permitida: ${String(c.op).replace("SVFOP_", "")}.`,
          );
        }
        return;
      case "LockingClause":
        throw new Rechazo("BLOQUEO_FILAS", "No se permite FOR UPDATE/SHARE.");
    }
    if (SENTENCIAS_ESCRITURA.has(tipo)) {
      throw new Rechazo("ESCRITURA", `Sentencia de escritura no permitida (${tipo}).`);
    }
    if (tipo.endsWith("Stmt")) {
      throw new Rechazo("NO_ES_SELECT", `Solo se permiten consultas SELECT (${tipo}).`);
    }
    if (!NODOS_GENERICOS.has(tipo)) {
      throw new Rechazo("CONSTRUCCION_NO_PERMITIDA", `Construcción SQL no permitida: ${tipo}.`);
    }
    this.visitarCampos(c, alcance, profundidad);
  }

  /** SELECT (también cada rama de UNION/INTERSECT/EXCEPT y cada subconsulta). */
  visitarSelect(sel: Objeto, alcanceExterior: Alcance, profundidad: number): void {
    if (sel.intoClause) {
      throw new Rechazo("ESCRITURA", "SELECT ... INTO crea una tabla; no se permite.");
    }
    if (Array.isArray(sel.lockingClause) && sel.lockingClause.length > 0) {
      throw new Rechazo("BLOQUEO_FILAS", "No se permite FOR UPDATE/SHARE.");
    }
    if (sel.limitOption === "LIMIT_OPTION_WITH_TIES") {
      throw new Rechazo("LIMITE_NO_VALIDO", "FETCH ... WITH TIES puede superar el límite.");
    }
    const alcance = esObjeto(sel.withClause)
      ? this.visitarWith(sel.withClause, alcanceExterior, profundidad + 1)
      : alcanceExterior;
    this.visitarCampos(sel, alcance, profundidad + 1, ["withClause"]);
  }

  /**
   * WITH: cada CTE ve los CTE anteriores (o todos si es RECURSIVE), igual que Postgres.
   * Devuelve el alcance para el cuerpo del SELECT. Si se permitiera ver CTE "posteriores",
   * un nombre sin esquema podría resolverse en la base a una relación real.
   */
  private visitarWith(w: Objeto, exterior: Alcance, profundidad: number): Alcance {
    const ctes = (Array.isArray(w.ctes) ? w.ctes : [])
      .map((x) => (esObjeto(x) && esObjeto(x.CommonTableExpr) ? x.CommonTableExpr : null));
    if (ctes.some((x) => x === null)) {
      throw new Rechazo("CONSTRUCCION_NO_PERMITIDA", "WITH con elementos no reconocidos.");
    }
    const nombres = (ctes as Objeto[]).map((x) => String(x.ctename));
    const todos = new Set([...exterior, ...nombres]);
    (ctes as Objeto[]).forEach((cte, i) => {
      if (cte.search_clause || cte.cycle_clause) {
        throw new Rechazo("CONSTRUCCION_NO_PERMITIDA", "WITH ... SEARCH/CYCLE no permitido.");
      }
      const visibles = w.recursive ? todos : new Set([...exterior, ...nombres.slice(0, i)]);
      this.visitarValor(cte.ctequery, visibles, "ctequery", profundidad + 1);
    });
    return todos;
  }

  private comprobarRelacion(rv: Objeto, alcance: Alcance): void {
    const esquema = typeof rv.schemaname === "string" ? rv.schemaname : null;
    const nombre = String(rv.relname);
    if (rv.catalogname) {
      throw new Rechazo("ESQUEMA_PROHIBIDO", "No se permite nombrar otra base de datos.");
    }
    if (esquema === null) {
      if (alcance.has(nombre)) return; // CTE local
      throw new Rechazo(
        "TABLA_SIN_ESQUEMA",
        `La relación "${nombre}" debe calificarse con su esquema (p. ej. agentes.${nombre}).`,
      );
    }
    const completo = `${esquema}.${nombre}`;
    if (!this.esquemasPermitidos.has(esquema)) {
      throw new Rechazo("ESQUEMA_PROHIBIDO", `Esquema no permitido: ${esquema}.`);
    }
    if (!this.vistasPermitidas.has(completo)) {
      throw new Rechazo("TABLA_NO_PERMITIDA", `Relación no permitida: ${completo}.`);
    }
    this.vistas.add(completo);
  }

  private comprobarFuncion(f: Objeto): void {
    const partes = nombresDe(f.funcname);
    const nombre = partes[partes.length - 1] ?? "";
    // `extract(...)`, `substring(... from ...)` llegan como pg_catalog.<fn>.
    const esquemaValido = partes.length === 1 ||
      (partes.length === 2 && partes[0] === "pg_catalog");
    if (!esquemaValido || !this.funciones.has(nombre)) {
      throw new Rechazo("FUNCION_NO_PERMITIDA", `Función no permitida: ${partes.join(".")}.`);
    }
  }

  private comprobarTipo(t: Objeto): void {
    const partes = nombresDe(t.names);
    const nombre = partes[partes.length - 1] ?? "";
    const esquemaValido = partes.length === 1 ||
      (partes.length === 2 && partes[0] === "pg_catalog");
    if (!esquemaValido || !TIPOS_PERMITIDOS.has(nombre)) {
      throw new Rechazo("TIPO_NO_PERMITIDO", `Tipo de dato no permitido: ${partes.join(".")}.`);
    }
  }

  private comprobarNombresCampo(campos: Json): void {
    for (const n of nombresDe(campos)) {
      if (PATRON_FUNCION_PELIGROSA.test(n)) {
        throw new Rechazo("FUNCION_NO_PERMITIDA", `Nombre no permitido: ${n}.`);
      }
    }
  }
}

/** Extrae los `String.sval` de una lista de nombres del AST. */
function nombresDe(lista: Json): string[] {
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((x) =>
    esObjeto(x) && esObjeto(x.String) && typeof x.String.sval === "string" ? [x.String.sval] : []
  );
}

// ---------------------------------------------------------------------------
// Texto: recorte y LIMIT
// ---------------------------------------------------------------------------
// libpg-query da posiciones en BYTES de UTF-8, no en índices de string de JS. Toda la
// edición de texto se hace sobre bytes para no romper con acentos o emojis.

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

interface Token {
  start: number;
  end: number;
  tokenName: string;
  text: string;
}

const esRelleno = (t: Token) =>
  t.tokenName === "SQL_COMMENT" || t.tokenName === "C_COMMENT" || t.text === ";";

/**
 * Ajusta el LIMIT de la sentencia y devuelve el texto final. `limitCount` es el nodo
 * del LIMIT/FETCH FIRST de nivel superior (si existe).
 */
function ajustarLimite(sql: string, sel: Objeto, limite: number): string {
  const bytes = codificador.encode(sql);
  const tokens = (scanSync(sql).tokens ?? []) as Token[];
  const utiles = tokens.filter((t) => !esRelleno(t));
  if (utiles.length === 0) throw new Rechazo("VACIO", "La consulta está vacía.");
  const inicio = utiles[0].start;
  const fin = utiles[utiles.length - 1].end;
  const texto = (a: number, b: number) => decodificador.decode(bytes.subarray(a, b));

  const lc = sel.limitCount;
  if (lc === undefined || lc === null) {
    // Sin LIMIT: se añade al final. Aplica a todo el SELECT (incluido un UNION completo).
    return `${texto(inicio, fin)} LIMIT ${limite}`;
  }
  const constante = esObjeto(lc) && esObjeto(lc.A_Const) ? lc.A_Const : null;
  if (!constante) {
    throw new Rechazo("LIMITE_NO_VALIDO", "El LIMIT debe ser un número entero literal.");
  }
  const valor = esObjeto(constante.ival)
    ? (typeof constante.ival.ival === "number" ? constante.ival.ival : 0)
    : null;
  if (valor !== null && valor >= 0 && valor <= limite) return texto(inicio, fin);
  if (valor === null && constante.isnull !== true) {
    throw new Rechazo("LIMITE_NO_VALIDO", "El LIMIT debe ser un número entero literal.");
  }
  // LIMIT mayor, LIMIT ALL o LIMIT NULL: se reemplaza el token del valor.
  const pos = typeof constante.location === "number" ? constante.location : -1;
  const token = tokens.find((t) => t.start === pos);
  if (!token || (valor !== null && valor < 0)) {
    throw new Rechazo("LIMITE_NO_VALIDO", "No se pudo ajustar el LIMIT de la consulta.");
  }
  return `${texto(inicio, token.start)}${limite}${texto(token.end, fin)}`;
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

interface Analisis {
  sel: Objeto;
  vistas: string[];
}

/** Analiza y valida estructuralmente una consulta. Lanza `Rechazo`. */
function analizar(sql: string, recorrido: () => Recorrido): Analisis {
  let ast: { stmts?: Array<{ stmt?: Json }> };
  try {
    ast = parseSync(sql);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Rechazo("ERROR_SINTAXIS", `SQL inválido: ${msg}`);
  }
  const stmts = ast.stmts ?? [];
  if (stmts.length === 0) throw new Rechazo("VACIO", "La consulta está vacía.");
  if (stmts.length > 1) {
    throw new Rechazo("VARIAS_SENTENCIAS", `Se esperaba una sentencia y hay ${stmts.length}.`);
  }
  const stmt = stmts[0].stmt;
  const tipo = esObjeto(stmt) ? Object.keys(stmt)[0] : "";
  if (tipo !== "SelectStmt") {
    if (SENTENCIAS_ESCRITURA.has(tipo)) {
      throw new Rechazo("ESCRITURA", `Sentencia de escritura no permitida (${tipo}).`);
    }
    throw new Rechazo("NO_ES_SELECT", `Solo se permiten consultas SELECT (${tipo}).`);
  }
  const sel = (stmt as Objeto).SelectStmt as Objeto;
  const r = recorrido();
  r.visitarSelect(sel, new Set(), 0);
  return { sel, vistas: [...r.vistas].sort() };
}

/**
 * Valida un SQL generado por un agente. Con cualquier SQL de entrada nunca lanza: siempre
 * devuelve un resultado (solo lanza TypeError si las OPCIONES están mal, error de programación).
 * Si es válido, `sql` es el texto que se debe ejecutar (con LIMIT garantizado) y
 * `vistas` las relaciones permitidas que usa.
 */
export function validarSql(sql: string, opciones: OpcionesValidador): ResultadoValidacion {
  const { vistasPermitidas, limiteFilas } = opciones;
  if (!Number.isInteger(limiteFilas) || limiteFilas < 1) {
    throw new TypeError("limiteFilas debe ser un entero positivo.");
  }
  for (const v of vistasPermitidas) {
    if (!/^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$/.test(v)) {
      throw new TypeError(`Vista mal formada en vistasPermitidas: "${v}" (esquema.nombre).`);
    }
  }
  const permitidas = new Set(vistasPermitidas);
  const funciones = new Set(opciones.funcionesPermitidas ?? FUNCIONES_PERMITIDAS_POR_DEFECTO);
  const longitudMaxima = opciones.longitudMaxima ?? LONGITUD_MAXIMA_POR_DEFECTO;
  const nuevoRecorrido = () => new Recorrido(permitidas, funciones);

  try {
    if (typeof sql !== "string" || sql.trim() === "") {
      throw new Rechazo("VACIO", "La consulta está vacía.");
    }
    if (sql.length > longitudMaxima) {
      throw new Rechazo(
        "DEMASIADO_LARGO",
        `La consulta tiene ${sql.length} caracteres; el máximo es ${longitudMaxima}.`,
      );
    }
    if (sql.includes("\0")) {
      throw new Rechazo("ERROR_SINTAXIS", "La consulta contiene un carácter nulo.");
    }
    const primero = analizar(sql, nuevoRecorrido);
    const final = ajustarLimite(sql, primero.sel, limiteFilas);

    // Segunda pasada sobre el texto que realmente se ejecutará: si la edición del LIMIT
    // hubiera cambiado el significado, aquí se detecta.
    const segundo = analizar(final, nuevoRecorrido);
    const lc = segundo.sel.limitCount;
    const valor = esObjeto(lc) && esObjeto(lc.A_Const) && esObjeto(lc.A_Const.ival)
      ? (lc.A_Const.ival.ival ?? 0)
      : null;
    if (typeof valor !== "number" || valor > limiteFilas) {
      throw new Rechazo("ERROR_INTERNO", "No se pudo garantizar el LIMIT de la consulta.");
    }
    if (segundo.vistas.join() !== primero.vistas.join()) {
      throw new Rechazo("ERROR_INTERNO", "El SQL final no coincide con el validado.");
    }
    return { ok: true, sql: final, vistas: segundo.vistas };
  } catch (e) {
    if (e instanceof Rechazo) return { ok: false, codigo: e.codigo, detalle: e.message };
    // Cualquier fallo inesperado (incluido un error del parser WASM) se trata como
    // rechazo: el validador falla cerrado, nunca abierto.
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, codigo: "ERROR_INTERNO", detalle: `Error al validar: ${msg}` };
  }
}

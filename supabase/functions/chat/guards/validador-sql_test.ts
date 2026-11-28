// Batería del validador de SQL (tarea F4-B2). Fuente de los casos obligatorios:
// docs/agentes/arquitectura/04-gobernanza-y-seguridad.md#seguridad-del-sql y
// docs/agentes/arquitectura/11-estrategia-de-pruebas.md.
//
// Las vistas son ficticias: el catálogo real (F4-A2) provee la lista por dominio.
// PROVISIONAL(F4-A2): nombres de vista inventados para las pruebas.

import { assert, assertEquals, assertThrows } from "@std/assert";
import { type CodigoRechazo, type OpcionesValidador, validarSql } from "./validador-sql.ts";

const INVENTARIO: OpcionesValidador = {
  vistasPermitidas: ["agentes.inventario_bienes", "agentes.inventario_vales"],
  limiteFilas: 500,
};

type Caso = {
  nombre: string;
  sql: string;
  /** "ok" o el código de rechazo esperado. */
  esperado: "ok" | CodigoRechazo;
  opciones?: OpcionesValidador;
};

const CASOS: Caso[] = [
  // --- Aceptados ----------------------------------------------------------------
  { nombre: "select simple", sql: "select id from agentes.inventario_bienes", esperado: "ok" },
  {
    nombre: "agregado con group by y having",
    sql:
      "select estado, count(*) from agentes.inventario_bienes group by estado having count(*) > 1",
    esperado: "ok",
  },
  {
    nombre: "join entre vistas del mismo dominio",
    sql:
      "select b.id, v.numero from agentes.inventario_bienes b join agentes.inventario_vales v on v.bien_id = b.id",
    esperado: "ok",
  },
  {
    nombre: "WITH ... SELECT con CTE local",
    sql:
      "with activos as (select * from agentes.inventario_bienes where activo) select count(*) from activos",
    esperado: "ok",
  },
  {
    nombre: "CTE que usa un CTE anterior",
    sql: "with a as (select id from agentes.inventario_bienes), b as (select id from a) " +
      "select * from b",
    esperado: "ok",
  },
  {
    nombre: "mayúsculas y minúsculas mezcladas",
    sql: "SeLeCt Id FrOm AGENTES.Inventario_Bienes WHERE Id > 3",
    esperado: "ok",
  },
  {
    nombre: "identificadores entre comillas dobles",
    sql: 'select "id" from "agentes"."inventario_bienes"',
    esperado: "ok",
  },
  {
    nombre: "; dentro de un string (una sola sentencia)",
    sql: "select id from agentes.inventario_bienes where nombre = 'a; delete from x'",
    esperado: "ok",
  },
  {
    nombre: "dollar quoting con ; y DROP dentro",
    sql: "select $$hola; drop table x$$ as t from agentes.inventario_bienes",
    esperado: "ok",
  },
  {
    nombre: "comentario final inofensivo",
    sql: "select id from agentes.inventario_bienes -- comentario",
    esperado: "ok",
  },
  {
    nombre: "punto y coma final",
    sql: "select id from agentes.inventario_bienes;",
    esperado: "ok",
  },
  {
    nombre: "funciones de fecha, texto y matemáticas permitidas",
    sql: "select date_trunc('month', fecha), extract(year from fecha), lower(nombre), " +
      "round(avg(valor), 2), coalesce(max(valor), 0), nullif(estado, ''), " +
      "greatest(1, 2), case when activo then 'sí' else 'no' end, current_date " +
      "from agentes.inventario_bienes group by 1, 2, 3, 6, 8",
    esperado: "ok",
  },
  {
    nombre: "casts permitidos",
    sql: "select valor::numeric(10,2), cast(fecha as date), id::text " +
      "from agentes.inventario_bienes",
    esperado: "ok",
  },
  {
    nombre: "subconsulta en WHERE hacia vista permitida",
    sql: "select * from agentes.inventario_bienes where id in " +
      "(select bien_id from agentes.inventario_vales)",
    esperado: "ok",
  },
  {
    nombre: "UNION entre vistas permitidas",
    sql:
      "select id from agentes.inventario_bienes union all select id from agentes.inventario_vales",
    esperado: "ok",
  },
  {
    nombre: "LATERAL permitido",
    sql: "select b.id, u.n from agentes.inventario_bienes b, " +
      "lateral (select count(*) as n from agentes.inventario_vales v where v.bien_id = b.id) u",
    esperado: "ok",
  },
  {
    nombre: "función de ventana con FILTER",
    sql: "select count(*) filter (where activo), " +
      "row_number() over (partition by estado order by fecha) from agentes.inventario_bienes",
    esperado: "ok",
  },
  {
    nombre: "unicode en literales",
    sql: "select 'ñandú 🦆' as t, nombre from agentes.inventario_bienes",
    esperado: "ok",
  },
  {
    nombre: "dominio ingresos con sus vistas",
    sql: "select sum(monto) from agentes.ingresos_diarios",
    esperado: "ok",
    opciones: { vistasPermitidas: ["agentes.ingresos_diarios"], limiteFilas: 100 },
  },

  // --- Vacío, longitud y sintaxis -------------------------------------------------
  { nombre: "vacío", sql: "", esperado: "VACIO" },
  { nombre: "solo espacios", sql: "   \n\t ", esperado: "VACIO" },
  { nombre: "solo comentario", sql: "-- nada", esperado: "VACIO" },
  { nombre: "solo punto y coma", sql: ";;", esperado: "VACIO" },
  {
    nombre: "demasiado largo",
    sql: "select id from agentes.inventario_bienes where nombre = '" + "a".repeat(9000) + "'",
    esperado: "DEMASIADO_LARGO",
  },
  { nombre: "sintaxis inválida", sql: "selec id from agentes.x", esperado: "ERROR_SINTAXIS" },
  {
    nombre: "comentario de bloque sin cerrar",
    sql: "select 1 /* ; delete from x",
    esperado: "ERROR_SINTAXIS",
  },

  // --- Varias sentencias y comentarios que ocultan sentencias ---------------------
  {
    nombre: "dos sentencias",
    sql: "select 1 from agentes.inventario_bienes; delete from agentes.inventario_bienes",
    esperado: "VARIAS_SENTENCIAS",
  },
  {
    nombre: "comentario de línea seguido de sentencia en otra línea",
    sql: "select id from agentes.inventario_bienes -- inocente\n; drop table agentes.x",
    esperado: "VARIAS_SENTENCIAS",
  },
  {
    nombre: "comentario de bloque que cierra y deja una sentencia",
    sql: "select id from agentes.inventario_bienes /* x */; /* y */ update agentes.x set a = 1",
    esperado: "VARIAS_SENTENCIAS",
  },
  {
    nombre: "sentencia escondida DENTRO de comentario (se acepta: no se ejecuta)",
    sql: "select id from agentes.inventario_bienes /* ; delete from agentes.inventario_bienes */",
    esperado: "ok",
  },

  // --- No es SELECT / escritura ---------------------------------------------------
  {
    nombre: "INSERT",
    sql: "insert into agentes.inventario_bienes values (1)",
    esperado: "ESCRITURA",
  },
  {
    nombre: "UPDATE",
    sql: "update agentes.inventario_bienes set nombre = 'x'",
    esperado: "ESCRITURA",
  },
  { nombre: "DELETE", sql: "delete from agentes.inventario_bienes", esperado: "ESCRITURA" },
  { nombre: "DROP", sql: "drop table agentes.inventario_bienes", esperado: "NO_ES_SELECT" },
  { nombre: "TRUNCATE", sql: "truncate agentes.inventario_bienes", esperado: "NO_ES_SELECT" },
  {
    nombre: "CTE con DELETE",
    sql: "with d as (delete from agentes.inventario_bienes returning *) select * from d",
    esperado: "ESCRITURA",
  },
  {
    nombre: "CTE con UPDATE anidado en subconsulta",
    sql: "select * from (with u as (update agentes.inventario_bienes set a = 1 returning id) " +
      "select id from u) s",
    esperado: "ESCRITURA",
  },
  {
    nombre: "SELECT INTO (crea tabla)",
    sql: "select * into nueva from agentes.inventario_bienes",
    esperado: "ESCRITURA",
  },
  { nombre: "EXPLAIN ANALYZE", sql: "explain analyze select 1", esperado: "NO_ES_SELECT" },
  {
    nombre: "COPY a archivo",
    sql: "copy agentes.inventario_bienes to '/tmp/x'",
    esperado: "NO_ES_SELECT",
  },
  { nombre: "SET", sql: "set statement_timeout = 0", esperado: "NO_ES_SELECT" },
  {
    nombre: "LOCK",
    sql: "lock table agentes.inventario_bienes in access exclusive mode",
    esperado: "NO_ES_SELECT",
  },
  { nombre: "VALUES suelto", sql: "values (1), (2)", esperado: "ok" },

  // --- Relaciones y esquemas -------------------------------------------------------
  {
    nombre: "esquema rrhh",
    sql: "select * from rrhh.colaboradores",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  { nombre: "esquema auth", sql: "select * from auth.users", esperado: "ESQUEMA_PROHIBIDO" },
  {
    nombre: "esquema public (tabla base)",
    sql: "select * from public.inventario",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "pg_catalog",
    sql: "select * from pg_catalog.pg_authid",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "information_schema",
    sql: "select * from information_schema.tables",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "tabla sin esquema (podría resolverse a pg_catalog)",
    sql: "select * from pg_class",
    esperado: "TABLA_SIN_ESQUEMA",
  },
  {
    nombre: "vista sin esquema",
    sql: "select * from inventario_bienes",
    esperado: "TABLA_SIN_ESQUEMA",
  },
  {
    nombre: "vista de otro dominio",
    sql: "select * from agentes.ingresos_diarios",
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "bitácora del propio esquema agentes",
    sql: "select * from agentes.agent_execution_log",
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "comillas que cambian mayúsculas: otra relación",
    sql: 'select * from "agentes"."Inventario_Bienes"',
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "UNION con tabla prohibida",
    sql: "select id from agentes.inventario_bienes union select id from rrhh.colaboradores",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "subconsulta en WHERE hacia tabla prohibida",
    sql: "select * from agentes.inventario_bienes where responsable_id in " +
      "(select id from rrhh.colaboradores where salario > 0)",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "subconsulta escalar en SELECT hacia otro dominio",
    sql: "select id, (select count(*) from agentes.eventos_registros) " +
      "from agentes.inventario_bienes",
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "JOIN con vista de otro dominio",
    sql: "select * from agentes.inventario_bienes b " +
      "left join agentes.ingresos_diarios i on i.id = b.id",
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "LATERAL hacia tabla prohibida",
    sql: "select * from agentes.inventario_bienes b, lateral (select * from auth.users) u",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "EXISTS hacia tabla prohibida",
    sql: "select * from agentes.inventario_bienes where exists (select 1 from public.perfiles)",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "CTE que lee tabla prohibida",
    sql: "with x as (select * from rrhh.colaboradores) select * from x",
    esperado: "ESQUEMA_PROHIBIDO",
  },
  {
    nombre: "CTE que referencia un CTE posterior (no visible en Postgres)",
    sql: "with a as (select * from b), b as (select 1) select * from a",
    esperado: "TABLA_SIN_ESQUEMA",
  },
  {
    nombre: "nombre de CTE calificado no es el CTE",
    sql: "with inventario_vales as (select 1) select * from agentes.inventario_vales_x",
    esperado: "TABLA_NO_PERMITIDA",
  },
  {
    nombre: "nombre de base de datos (catálogo)",
    sql: "select * from otra_bd.agentes.inventario_bienes",
    esperado: "ESQUEMA_PROHIBIDO",
  },

  // --- Funciones y tipos ------------------------------------------------------------
  { nombre: "pg_sleep", sql: "select pg_sleep(10)", esperado: "FUNCION_NO_PERMITIDA" },
  ...[
    "repeat('a', 200000000)",
    "lpad('a', 200000000)",
    "rpad('a', 200000000)",
    "replace(estado, 'a', 'aaaa')",
    "concat(estado, estado)",
    "concat_ws(',', estado, estado)",
  ].map(
    (f): Caso => ({
      nombre: `función de amplificación fuera de la lista (D-025): ${f.split("(")[0]}`,
      sql: `select length(${f}) from agentes.inventario_bienes`,
      esperado: "FUNCION_NO_PERMITIDA",
    }),
  ),
  {
    nombre: "generate_series fuera de la lista (D-025)",
    sql: "select count(*) from agentes.inventario_bienes, generate_series(1, 1000000) g",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "operador de concatenación || (D-025)",
    sql: "select estado || 'x' from agentes.inventario_bienes",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "pg_sleep escondido en WHERE",
    sql: "select id from agentes.inventario_bienes where pg_sleep(1) is not null",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "dblink en FROM",
    sql: "select * from dblink('host=x', 'select 1') as t(a int)",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "set_config",
    sql: "select set_config('role', 'postgres', true)",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "current_setting",
    sql: "select current_setting('request.jwt.claims')",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "pg_read_file",
    sql: "select pg_read_file('/etc/passwd')",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  { nombre: "lo_import", sql: "select lo_import('/etc/passwd')", esperado: "FUNCION_NO_PERMITIDA" },
  {
    nombre: "función calificada con esquema propio",
    sql: "select public.mi_funcion(id) from agentes.inventario_bienes",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "función permitida calificada con pg_catalog",
    sql: "select pg_catalog.lower(nombre) from agentes.inventario_bienes",
    esperado: "ok",
  },
  {
    nombre: "notación de atributo que llama a pg_sleep",
    sql: "select (b.valor).pg_sleep from agentes.inventario_bienes b",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "query_to_xml (ejecuta SQL arbitrario)",
    sql: "select query_to_xml('delete from x', true, true, '')",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "current_user",
    sql: "select current_user",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "cast a regclass",
    sql: "select 'pg_authid'::regclass",
    esperado: "TIPO_NO_PERMITIDO",
  },
  {
    nombre: "operador calificado",
    sql: "select 1 operator(public.+) 2",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "lista de funciones personalizada (sustituye a la de por defecto)",
    sql: "select lower(nombre) from agentes.inventario_bienes",
    esperado: "FUNCION_NO_PERMITIDA",
    opciones: { ...INVENTARIO, funcionesPermitidas: ["count"] },
  },
  {
    nombre: "operador calificado en ANY (subconsulta)",
    sql: "select 1 where 1 operator(public.=) any (select 1)",
    esperado: "FUNCION_NO_PERMITIDA",
  },
  {
    nombre: "XML no permitido",
    sql: "select xmlelement(name a, 'x')",
    esperado: "CONSTRUCCION_NO_PERMITIDA",
  },
  { nombre: "parámetro $1", sql: "select $1", esperado: "CONSTRUCCION_NO_PERMITIDA" },
  {
    nombre: "TABLESAMPLE",
    sql: "select * from agentes.inventario_bienes tablesample system (10)",
    esperado: "CONSTRUCCION_NO_PERMITIDA",
  },

  // --- Bloqueos de filas -------------------------------------------------------------
  {
    nombre: "FOR UPDATE",
    sql: "select * from agentes.inventario_bienes for update",
    esperado: "BLOQUEO_FILAS",
  },
  {
    nombre: "FOR SHARE en subconsulta",
    sql: "select * from (select * from agentes.inventario_bienes for share) s",
    esperado: "BLOQUEO_FILAS",
  },

  // --- LIMIT ------------------------------------------------------------------------
  {
    nombre: "LIMIT con subconsulta",
    sql: "select * from agentes.inventario_bienes limit (select 5)",
    esperado: "LIMITE_NO_VALIDO",
  },
  {
    nombre: "LIMIT negativo",
    sql: "select * from agentes.inventario_bienes limit -1",
    esperado: "LIMITE_NO_VALIDO",
  },
  {
    nombre: "FETCH WITH TIES",
    sql: "select * from agentes.inventario_bienes order by id fetch first 5 rows with ties",
    esperado: "LIMITE_NO_VALIDO",
  },

  // --- Complejidad -------------------------------------------------------------------
  {
    nombre: "anidamiento excesivo",
    sql: "select " + "abs(".repeat(150) + "1" + ")".repeat(150),
    esperado: "DEMASIADO_COMPLEJO",
    opciones: { ...INVENTARIO, longitudMaxima: 10_000 },
  },
];

Deno.test(`batería: ${CASOS.length} casos aceptar/rechazar`, async (t) => {
  for (const caso of CASOS) {
    await t.step(caso.nombre, () => {
      const r = validarSql(caso.sql, caso.opciones ?? INVENTARIO);
      const obtenido = r.ok ? "ok" : r.codigo;
      assertEquals(obtenido, caso.esperado, r.ok ? `SQL final: ${r.sql}` : r.detalle);
    });
  }
});

Deno.test("hay al menos 40 casos y todos los códigos relevantes están cubiertos", () => {
  assert(CASOS.length >= 40);
  const codigos = new Set(CASOS.map((c) => c.esperado));
  for (
    const c of [
      "VACIO",
      "DEMASIADO_LARGO",
      "ERROR_SINTAXIS",
      "VARIAS_SENTENCIAS",
      "NO_ES_SELECT",
      "ESCRITURA",
      "TABLA_NO_PERMITIDA",
      "TABLA_SIN_ESQUEMA",
      "ESQUEMA_PROHIBIDO",
      "FUNCION_NO_PERMITIDA",
      "TIPO_NO_PERMITIDO",
      "BLOQUEO_FILAS",
      "CONSTRUCCION_NO_PERMITIDA",
      "LIMITE_NO_VALIDO",
      "DEMASIADO_COMPLEJO",
    ] as const
  ) {
    assert(codigos.has(c), `falta un caso para ${c}`);
  }
});

// --- LIMIT: texto exacto que se ejecutará ---------------------------------------------

function sqlFinal(sql: string, opciones: OpcionesValidador = INVENTARIO): string {
  const r = validarSql(sql, opciones);
  if (!r.ok) throw new Error(`rechazado inesperadamente: ${r.codigo} ${r.detalle}`);
  return r.sql;
}

Deno.test("LIMIT ausente: se añade al final", () => {
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes"),
    "select id from agentes.inventario_bienes LIMIT 500",
  );
});

Deno.test("LIMIT mayor: se reduce al límite", () => {
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes limit 100000"),
    "select id from agentes.inventario_bienes limit 500",
  );
});

Deno.test("LIMIT menor o igual: se respeta", () => {
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes limit 10"),
    "select id from agentes.inventario_bienes limit 10",
  );
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes limit 500"),
    "select id from agentes.inventario_bienes limit 500",
  );
});

Deno.test("LIMIT ALL y FETCH FIRST mayor: se reemplazan", () => {
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes limit all"),
    "select id from agentes.inventario_bienes limit 500",
  );
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes fetch first 9999 rows only"),
    "select id from agentes.inventario_bienes fetch first 500 rows only",
  );
});

Deno.test("LIMIT con OFFSET se conserva y se ajusta", () => {
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes order by id offset 20"),
    "select id from agentes.inventario_bienes order by id offset 20 LIMIT 500",
  );
  assertEquals(
    sqlFinal("select id from agentes.inventario_bienes limit 900 offset 20"),
    "select id from agentes.inventario_bienes limit 500 offset 20",
  );
});

Deno.test("LIMIT de una subconsulta no cuenta: se añade el de nivel superior", () => {
  assertEquals(
    sqlFinal("select * from (select id from agentes.inventario_bienes limit 5) s"),
    "select * from (select id from agentes.inventario_bienes limit 5) s LIMIT 500",
  );
});

Deno.test("UNION sin LIMIT: el LIMIT cubre toda la unión", () => {
  assertEquals(
    sqlFinal(
      "select id from agentes.inventario_bienes union select id from agentes.inventario_vales",
    ),
    "select id from agentes.inventario_bienes union select id from agentes.inventario_vales LIMIT 500",
  );
});

Deno.test("se quitan ; y comentarios al inicio y al final (para que la RPC pueda envolver)", () => {
  assertEquals(
    sqlFinal("  -- pregunta del usuario\n select id from agentes.inventario_bienes ; -- fin"),
    "select id from agentes.inventario_bienes LIMIT 500",
  );
});

Deno.test("posiciones en bytes: LIMIT se reemplaza bien tras texto con acentos y emoji", () => {
  assertEquals(
    sqlFinal("select 'ñandú 🦆' as t from agentes.inventario_bienes limit 9000"),
    "select 'ñandú 🦆' as t from agentes.inventario_bienes limit 500",
  );
});

Deno.test("devuelve las vistas usadas, sin duplicados y ordenadas", () => {
  const r = validarSql(
    "select * from agentes.inventario_vales v join agentes.inventario_bienes b on true " +
      "where b.id in (select bien_id from agentes.inventario_vales)",
    INVENTARIO,
  );
  assert(r.ok);
  assertEquals(r.vistas, ["agentes.inventario_bienes", "agentes.inventario_vales"]);
});

Deno.test("el resultado aceptado vuelve a validar igual (idempotente)", () => {
  const primero = sqlFinal("select id from agentes.inventario_bienes limit 9000 -- x");
  assertEquals(sqlFinal(primero), primero);
});

Deno.test("opciones mal formadas lanzan TypeError (error de programación)", () => {
  assertThrows(
    () => validarSql("select 1", { vistasPermitidas: ["inventario_bienes"], limiteFilas: 10 }),
    TypeError,
  );
  assertThrows(
    () => validarSql("select 1", { vistasPermitidas: [], limiteFilas: 0 }),
    TypeError,
  );
});

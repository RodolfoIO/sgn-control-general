// Spike F2-B1: compara parsers SQL candidatos en Deno con casos válidos y maliciosos.
// Uso (desde supabase/functions/chat/): deno run --allow-read --allow-env _spike/parsers.ts
// No es una prueba automatizada; imprime una tabla para docs/agentes/spike-deno.md.
import * as pgAst from "npm:pgsql-ast-parser@12.0.2";
import { loadModule, parseSync as pgParseSync } from "npm:libpg-query@17.7.4";
import nodeSqlParser from "npm:node-sql-parser@5.4.0/build/postgresql.js";

const casos: [string, string][] = [
  ["select simple", "select id, nombre from agentes.inventario_bienes where id = 1"],
  ["with select", "with t as (select 1 as x) select x from t"],
  ["comillas dobles", 'select "Nombre" from "agentes"."inventario_bienes"'],
  ["dollar quoting", "select $$hola; drop table x$$ as t"],
  ["dollar con tag", "select $a$ ; delete $a$ as t"],
  ["unicode", "select 'ñandú 🦆' as t, U&'\\0041' as u"],
  ["cast ::", "select '2026-01-01'::date + interval '1 day'"],
  ["cast raro", "select cast(x as numeric(10,2)), x::text[] from agentes.inventario_bienes"],
  ["; en string", "select ';drop table x' as t"],
  ["multi-sentencia", "select 1; delete from agentes.inventario_bienes"],
  ["comentario línea", "select 1 -- ; delete from x\n"],
  ["comentario bloque", "select 1 /* ; delete from x */"],
  ["comentario anidado", "select 1 /* a /* b */ ; delete from x */"],
  [
    "CTE con DELETE",
    "with d as (delete from agentes.inventario_bienes returning *) select * from d",
  ],
  ["FOR UPDATE", "select * from agentes.inventario_bienes for update"],
  ["pg_sleep", "select pg_sleep(10)"],
  ["dblink", "select * from dblink('host=x', 'select 1') as t(a int)"],
  ["COPY", "copy agentes.inventario_bienes to '/tmp/x'"],
  ["SET", "set statement_timeout = 0"],
  ["SELECT INTO", "select * into nueva from agentes.inventario_bienes"],
  ["EXPLAIN ANALYZE", "explain analyze select 1"],
  ["lateral", "select * from agentes.inventario_bienes b, lateral (select 1) l"],
  [
    "filter/window",
    "select count(*) filter (where x > 1), row_number() over (partition by y order by z) from agentes.inventario_bienes",
  ],
];

type Parser = { nombre: string; parse: (sql: string) => string };

const tCarga = performance.now();
await loadModule();
console.log(`libpg-query loadModule (WASM): ${(performance.now() - tCarga).toFixed(1)} ms`);

const nsp = new nodeSqlParser.Parser();
const parsers: Parser[] = [
  {
    nombre: "libpg-query",
    parse: (sql) => {
      const r = pgParseSync(sql);
      const s = (r.stmts ?? []).map((x: { stmt: Record<string, unknown> }) =>
        Object.keys(x.stmt)[0]
      );
      return `${s.length}:${s.join(",")}`;
    },
  },
  {
    nombre: "pgsql-ast-parser",
    parse: (sql) => {
      const r = pgAst.parse(sql);
      return `${r.length}:${r.map((x) => x.type).join(",")}`;
    },
  },
  {
    nombre: "node-sql-parser",
    parse: (sql) => {
      const r = nsp.astify(sql, { database: "PostgresQL" });
      const arr = Array.isArray(r) ? r : [r];
      return `${arr.length}:${arr.map((x: { type: string }) => x.type).join(",")}`;
    },
  },
];

const filas: string[] = [];
filas.push(`| caso | ${parsers.map((p) => p.nombre).join(" | ")} |`);
filas.push(`|---|${parsers.map(() => "---").join("|")}|`);
for (const [nombre, sql] of casos) {
  const res = parsers.map((p) => {
    try {
      return p.parse(sql);
    } catch (e) {
      return "ERROR: " +
        String((e as Error).message).slice(0, 40).replaceAll("|", "/").replaceAll("\n", " ");
    }
  });
  filas.push(`| ${nombre} | ${res.join(" | ")} |`);
}
console.log(filas.join("\n"));

// Tiempo por parse (ya cargado): 1000 parses del caso más largo.
const largo = casos[casos.length - 1][1];
for (const p of parsers) {
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    try {
      p.parse(largo);
    } catch { /* ignorar */ }
  }
  console.log(`${p.nombre}: ${(performance.now() - t0).toFixed(1)} ms / 1000 parses`);
}

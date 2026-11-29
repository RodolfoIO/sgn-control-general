import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { DOMINIOS } from "../contract.ts";
import {
  CATALOGO,
  describirCatalogoParaOrquestador,
  describirDominioParaPrompt,
  vistasPermitidas,
} from "./catalogo.ts";

Deno.test("catalogo: solo contiene los 3 dominios del contrato", () => {
  assertEquals(Object.keys(CATALOGO).sort(), [...DOMINIOS].sort());
});

Deno.test("catalogo: todas las vistas están en el esquema agentes", () => {
  for (const d of DOMINIOS) {
    for (const v of vistasPermitidas(d)) {
      assert(/^agentes\.[a-z_]+$/.test(v), `${d}: ${v}`);
    }
  }
});

Deno.test("catalogo: ninguna vista ni ejemplo toca rrhh, auth, autorizacion o tablas base", () => {
  const prohibidos = /\b(rrhh|auth|autorizacion|inventario|ingresos|eventos|infraestructura)\./i;
  for (const d of DOMINIOS) {
    for (const e of CATALOGO[d].ejemplos) {
      assert(!prohibidos.test(e.sql), `${d}: ${e.sql}`);
    }
  }
});

Deno.test("catalogo: los ejemplos solo usan vistas permitidas de su dominio", () => {
  for (const d of DOMINIOS) {
    const permitidas = new Set(vistasPermitidas(d));
    for (const e of CATALOGO[d].ejemplos) {
      const usadas = [...e.sql.matchAll(/\bagentes\.[a-z_]+/g)].map((m) => m[0]);
      assert(usadas.length > 0, e.pregunta);
      for (const u of usadas) assert(permitidas.has(u), `${d}: ${u} no permitida`);
      assert(/^\s*select\b/i.test(e.sql), "solo SELECT");
    }
  }
});

Deno.test("catalogo: cada dominio tiene descripción, vistas con columnas y 2-3 ejemplos", () => {
  for (const d of DOMINIOS) {
    const c = CATALOGO[d];
    assert(c.descripcion.length > 0);
    assert(c.ejemplos.length >= 2 && c.ejemplos.length <= 3, d);
    for (const v of c.vistas) {
      assert(v.columnas.length > 0, v.nombre);
      for (const col of v.columnas) assert(col.descripcion.length > 0, `${v.nombre}.${col.nombre}`);
    }
  }
});

Deno.test("catalogo: ninguna columna expone datos personales evidentes", () => {
  const personales =
    /responsable|operador|solicitante|encargado|administrador|telefono|correo|email|dpi|registrado_por|creado_por|_id$/;
  for (const d of DOMINIOS) {
    for (const v of CATALOGO[d].vistas) {
      for (const col of v.columnas) {
        assert(!personales.test(col.nombre), `${v.nombre}.${col.nombre}`);
      }
    }
  }
});

Deno.test("catalogo: las vistas de un dominio no aparecen en otro (salvo la común)", () => {
  for (const d of DOMINIOS) {
    for (const v of vistasPermitidas(d)) {
      if (v === "agentes.instalaciones") continue;
      assert(v.startsWith(`agentes.${d}_`), `${v} debe llevar el prefijo de ${d}`);
    }
  }
});

Deno.test("catalogo: la descripción para el orquestador es determinista y sin SQL", () => {
  const a = describirCatalogoParaOrquestador();
  assertEquals(a, describirCatalogoParaOrquestador());
  for (const d of DOMINIOS) assertStringIncludes(a, `### ${d}`);
  assert(!/\bselect\b/i.test(a));
  assert(!a.includes("agentes."), "el orquestador no necesita nombres de vistas");
});

Deno.test("catalogo: la descripción de un dominio incluye solo sus vistas y ejemplos", () => {
  const t = describirDominioParaPrompt("ingresos");
  assertEquals(t, describirDominioParaPrompt("ingresos"));
  assertStringIncludes(t, "agentes.ingresos_diarios");
  assertStringIncludes(t, "agentes.instalaciones");
  assert(!t.includes("agentes.inventario_"));
  assert(!t.includes("agentes.eventos_"));
  assertStringIncludes(t, "select");
});

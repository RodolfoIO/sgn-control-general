// Cliente falso de la RPC de consulta (tarea F4-B3), para pruebas de nodos y del flujo.
//
// Reglas evaluadas en orden; gana la primera que coincide en dominio y en `sql` exacto
// (normalizado) o en `patron` (expresión regular, sin distinguir mayúsculas). Una regla
// devuelve `filas` (puede ser `[]` para SIN_DATOS) o lanza `ErrorConsulta(error)`.
// Sin regla que coincida: cero filas (o error, si `sinCoincidencia = "error"`).
//
// `datos/fixtures/<usuario>.json` trae reglas realistas por usuario de prueba con las
// cifras del seed (docs/agentes/entorno-local.md).

import { rpcEjecutarConsultaResponseSchema } from "../contract.ts";
import type { Dominio, RpcEjecutarConsultaResponse } from "../contract.ts";
import type { ClienteRPC } from "../flujo/types.ts";
import { ErrorConsulta, type TipoErrorConsulta } from "./errores.ts";
import fixtureAdmin from "./fixtures/admin.json" with { type: "json" };
import fixtureRegion from "./fixtures/region.json" with { type: "json" };
import fixtureInventario from "./fixtures/inventario.json" with { type: "json" };
import fixtureSinAsistente from "./fixtures/sinasistente.json" with { type: "json" };

export interface ReglaConsulta {
  dominio: Dominio;
  /** SQL exacto (se comparan sin mayúsculas ni espacios extra). */
  sql?: string;
  /** Expresión regular sobre el SQL, sin distinguir mayúsculas. */
  patron?: string;
  filas?: RpcEjecutarConsultaResponse;
  error?: TipoErrorConsulta;
  nota?: string;
}

export interface FixtureUsuario {
  usuario: string;
  nota?: string;
  reglas: ReglaConsulta[];
}

export type UsuarioPrueba = "admin" | "region" | "inventario" | "sinasistente";

export const FIXTURES: Record<UsuarioPrueba, FixtureUsuario> = {
  admin: fixtureAdmin as FixtureUsuario,
  region: fixtureRegion as FixtureUsuario,
  inventario: fixtureInventario as FixtureUsuario,
  sinasistente: fixtureSinAsistente as FixtureUsuario,
};

export interface ClienteRpcFake extends ClienteRPC {
  /** Consultas recibidas, para comprobar qué dominios y SQL llegaron a la RPC. */
  readonly llamadas: { dominio: Dominio; sql: string }[];
}

const normalizar = (sql: string) => sql.trim().toLowerCase().replace(/\s+/g, " ");

export function crearClienteRpcFake(
  opciones: { reglas?: ReglaConsulta[]; sinCoincidencia?: "vacio" | "error" } = {},
): ClienteRpcFake {
  const reglas = (opciones.reglas ?? []).map((r) => ({
    ...r,
    regex: r.patron ? new RegExp(r.patron, "i") : null,
  }));
  const llamadas: { dominio: Dominio; sql: string }[] = [];

  return {
    llamadas,
    ejecutar(dominio, sql) {
      llamadas.push({ dominio, sql });
      const regla = reglas.find((r) =>
        r.dominio === dominio &&
        ((r.sql !== undefined && normalizar(r.sql) === normalizar(sql)) ||
          (r.regex !== null && r.regex.test(sql)))
      );
      if (!regla) {
        if (opciones.sinCoincidencia === "error") {
          return Promise.reject(
            new ErrorConsulta("sql_invalido", `sin regla para ${dominio}: ${sql}`),
          );
        }
        return Promise.resolve([]);
      }
      if (regla.error) {
        return Promise.reject(new ErrorConsulta(regla.error, `error simulado (${regla.error})`));
      }
      // Copia validada: una prueba no puede alterar el fixture compartido.
      return Promise.resolve(
        rpcEjecutarConsultaResponseSchema.parse(structuredClone(regla.filas ?? [])),
      );
    },
  };
}

/** Cliente falso con las cifras del seed para un usuario de prueba. */
export function crearClienteRpcFakeDe(usuario: UsuarioPrueba): ClienteRpcFake {
  return crearClienteRpcFake({ reglas: FIXTURES[usuario].reglas });
}

/** Usuario de prueba cuyo fixture declara ese correo (sin distinguir mayúsculas), o null. */
export function usuarioPruebaDeEmail(email: string | null | undefined): UsuarioPrueba | null {
  const buscado = (email ?? "").trim().toLowerCase();
  const par = (Object.entries(FIXTURES) as [UsuarioPrueba, FixtureUsuario][])
    .find(([, f]) => f.usuario.toLowerCase() === buscado);
  return par ? par[0] : null;
}

/**
 * Cliente falso según el correo del usuario autenticado (modo `CONSULTA_MODO=fake` del
 * compose). Un correo sin fixture recibe cero filas en todo: nunca ve las cifras de otro.
 * PROVISIONAL(F4-A3): se usa mientras no exista `public.agentes_ejecutar_consulta`.
 */
export function crearClienteRpcFakePorEmail(email: string | null | undefined): ClienteRpcFake {
  const usuario = usuarioPruebaDeEmail(email);
  return usuario ? crearClienteRpcFakeDe(usuario) : crearClienteRpcFake();
}

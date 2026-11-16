// Plantilla genérica de agente de dominio (tarea F4-B4, [núcleo]).
// Inventario (F4-B4), Ingresos (F4-A5) y Eventos (F4-C1) solo aportan su `prompt.md`:
//
//   export const agenteInventario = crearAgenteDominio("inventario", PROMPT_DOMINIO_INVENTARIO);
//
// Flujo de una ejecución (lo invoca el nodo `dominios`, en paralelo con los demás dominios):
//   1. El modelo propone `{ sql, vistas }` en el sobre común (`SobreDominio`).
//   2. Sobre distinto de OK (FALTA_INFO, SIN_DATOS, ESCALAR) → se devuelve tal cual, sin SQL.
//   3. El SQL pasa por el validador (`guards/validador-sql.ts`) con las vistas del catálogo del
//      dominio y el límite de filas de la configuración. Rechazado → ESCALAR; el SQL rechazado
//      NUNCA llega a la RPC.
//   4. El SQL validado (con LIMIT garantizado) se ejecuta con `ctx.rpc` (JWT del usuario, RLS).
//      `ErrorConsulta` → ESCALAR. 0 filas → SIN_DATOS.
//   5. OK → SQL validado, vistas que de verdad usa (según el validador) y filas.
//
// Lo que este módulo NO hace, a propósito:
//   - No escribe la bitácora: el nodo `dominios` escribe una fila `dominio_<d>` con
//     `herramientas = { sql, vistas, filas }` a partir del ResultadoDominio.
//   - No captura `ErrorProveedor`: el nodo `dominios` reintenta una vez `salida_invalida` y
//     convierte cualquier otro error en ESCALAR solo para este dominio.
//   - No reintenta un SQL rechazado pidiéndole al modelo que lo corrija. Ese ciclo de
//     autocorrección es justo el criterio que D-010 fija para pasar a LangGraph; mientras no se
//     decida, un rechazo escala (y queda en la bitácora con su código para medir cuántas veces
//     pasa).

import { dominioAgenteSchema } from "../../contract.ts";
import type { Dominio } from "../../contract.ts";
import { describirDominioParaPrompt, vistasPermitidas } from "../../domains/catalogo.ts";
import { ErrorConsulta } from "../../datos/errores.ts";
import type { AgenteDominio, EstadoFlujo, ResultadoDominio } from "../../flujo/types.ts";
import { validarSql } from "../../guards/validador-sql.ts";
import { neutralizarMarcas, recortarTexto } from "./delimitar.ts";
import { entradaConversacion } from "./entrada.ts";

/** Faltante por defecto si el modelo dice FALTA_INFO sin decir qué falta. */
export const FALTANTE_POR_DEFECTO_DOMINIO = "una precisión sobre la pregunta";

/** Caracteres del SQL rechazado que se guardan en el mensaje (solo va a la bitácora). */
const MAX_SQL_EN_MENSAJE = 300;

/**
 * Prompt de sistema del agente: instrucciones del dominio + catálogo del dominio (vistas,
 * columnas y ejemplos pregunta → SQL). Todo es estable: no lleva pregunta, fecha ni usuario,
 * así que el prefijo es idéntico en todas las llamadas de ese dominio (caché de prompts).
 */
export function construirSistemaDominio(dominio: Dominio, instrucciones: string): string {
  return `${instrucciones}\n${describirDominioParaPrompt(dominio)}\n`;
}

/** Parte variable: historial breve + pregunta, ambos delimitados como texto no confiable. */
export function construirEntradaDominio(estado: Readonly<EstadoFlujo>): string {
  return entradaConversacion(estado.pregunta, estado.historial);
}

const resultado = (
  dominio: Dominio,
  r: Omit<ResultadoDominio, "dominio" | "vistas" | "filas"> & Partial<ResultadoDominio>,
): ResultadoDominio => ({ dominio, vistas: [], filas: [], ...r });

export interface AgenteDominioConSistema extends AgenteDominio {
  /** Prompt de sistema exacto que se envía (para pruebas y depuración). */
  readonly sistema: string;
  readonly dominio: Dominio;
}

export function crearAgenteDominio(
  dominio: Dominio,
  instrucciones: string,
): AgenteDominioConSistema {
  const sistema = construirSistemaDominio(dominio, instrucciones);
  const vistas = vistasPermitidas(dominio);

  const agente: AgenteDominio = async (estado, ctx) => {
    // 1. Propuesta del modelo.
    const cfg = ctx.config.dominio;
    const { salida: s } = await ctx.llm.generar({
      agente: `dominio_${dominio}`,
      modelo: cfg.modelo,
      esfuerzo: cfg.esfuerzo,
      maxTokensSalida: cfg.maxTokensSalida,
      sistema,
      entrada: construirEntradaDominio(estado),
      esquema: dominioAgenteSchema,
      claveEscenario: estado.pregunta,
    });

    // 2. El modelo no propone consulta: su estado manda y no se ejecuta nada.
    if (s.estado !== "OK") {
      return resultado(dominio, {
        estado: s.estado,
        sql: null,
        mensaje: s.mensaje,
        faltante: s.estado === "FALTA_INFO"
          ? s.faltante?.trim() || FALTANTE_POR_DEFECTO_DOMINIO
          : null,
      });
    }

    // 3. Primera capa de seguridad: el validador decide, no el modelo. Las `vistas` que el
    //    modelo declara se ignoran; valen las que el validador encuentra en el AST.
    const v = validarSql(s.datos.sql, {
      vistasPermitidas: vistas,
      limiteFilas: ctx.config.limites.limiteFilasSql,
    });
    if (!v.ok) {
      const propuesto = recortarTexto(
        neutralizarMarcas(s.datos.sql.replace(/\s+/g, " ").trim()),
        MAX_SQL_EN_MENSAJE,
      );
      return resultado(dominio, {
        estado: "ESCALAR",
        sql: null, // nunca se ejecutó: no aparece en `consultas`
        mensaje:
          `SQL rechazado por el validador (${v.codigo}): ${v.detalle} SQL propuesto: ${propuesto}`,
        faltante: null,
      });
    }

    // 4. Ejecución con el JWT del usuario (la RLS de las vistas filtra su alcance).
    let filas;
    try {
      filas = await ctx.rpc.ejecutar(dominio, v.sql);
    } catch (e) {
      if (!(e instanceof ErrorConsulta)) throw e;
      return resultado(dominio, {
        estado: "ESCALAR",
        sql: v.sql, // sí llegó a la base: se conserva para la bitácora y `consultas`
        vistas: v.vistas,
        mensaje: `error de la consulta (${e.tipo})`,
        faltante: null,
      });
    }

    // 5. Sin filas no hay nada que analizar ni que mostrar.
    if (filas.length === 0) {
      return resultado(dominio, {
        estado: "SIN_DATOS",
        sql: v.sql,
        vistas: v.vistas,
        mensaje: s.mensaje,
        faltante: null,
      });
    }
    return resultado(dominio, {
      estado: "OK",
      sql: v.sql,
      vistas: v.vistas,
      filas,
      mensaje: s.mensaje,
      faltante: null,
    });
  };

  return Object.assign(agente, { sistema, dominio });
}

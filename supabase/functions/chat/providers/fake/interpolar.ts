// Interpolación de cifras del proveedor falso (tarea F3-C1/F4-C2).
//
// Problema: el analista y la comunicación de salida del fake devuelven textos escritos de
// antemano en `escenarios.json`. Si ese texto lleva "1332847" y la base real (o el fixture de
// otro usuario) devuelve otra cosa, el verificador de cifras rechaza la respuesta y el escenario
// deja de ser reproducible con datos reales. Solución: el texto del escenario puede llevar
// marcadores que el fake resuelve con las FILAS QUE RECIBIÓ en la entrada, igual que haría un
// modelo honesto. Así las cifras salen siempre de las filas y el verificador las acepta.
//
// Marcadores (dentro de `analista.datos.respuesta` y `comunicacion_salida.datos.respuesta_formateada`):
//   {{inventario.0.total_bienes}}           valor de la columna en la fila 0 del dominio
//   {{ingresos.0.total_personas|miles}}     igual, con separador de miles ("1,332,847")
//   {{eventos.n}}                           número de filas del dominio que recibió el fake
//   {{ingresos[instalacion=Estadio Petén].total_personas}}
//                                           fila del dominio cuya columna vale lo indicado (por
//                                           nombre, no por posición); el valor puede venir de otra
//                                           fila con `@dominio.fila.columna`, p. ej.
//                                           {{ingresos[instalacion=@inventario.0.instalacion].total}}
//   {{borrador}}                            texto del borrador del analista (solo en la salida)
//
// Si el analista usa marcadores, `cifras_usadas` se reconstruye con los números que resolvió
// (la lista fija del escenario queda como documentación del caso del usuario `admin`).
// Un marcador que no se puede resolver (dominio o columna ausente) lanza `salida_invalida`:
// es un fallo del escenario, no algo que se rellene con un número inventado.

import { APERTURA_DATOS, CIERRE_DATOS } from "../../agents/comun/delimitar.ts";

export type FilasPorDominio = Record<string, Record<string, unknown>[]>;

const BLOQUE_DATOS = new RegExp(
  `${APERTURA_DATOS}([^\\n]*)\\n([\\s\\S]*?)\\n${CIERRE_DATOS}`,
  "g",
);
const BLOQUE_BORRADOR = /<<<RESPUESTA_BORRADOR\n([\s\S]*?)\nRESPUESTA_BORRADOR>>>/;
const MARCADOR = /\{\{\s*([^{}]+?)\s*\}\}/g;

/** Filas que el agente recibió en su entrada, por dominio (el primer bloque de cada dominio). */
export function extraerFilasDeEntrada(entrada: string): FilasPorDominio {
  const salida: FilasPorDominio = {};
  for (const m of entrada.matchAll(BLOQUE_DATOS)) {
    const dominio = /\bdominio=([a-z_]+)/.exec(m[1])?.[1];
    if (!dominio || dominio in salida) continue;
    try {
      const filas = JSON.parse(m[2]);
      if (Array.isArray(filas)) salida[dominio] = filas;
    } catch {
      // Un bloque ilegible no aporta filas; el marcador que lo necesite fallará con claridad.
    }
  }
  return salida;
}

/** Borrador del analista que recibió la comunicación de salida, o null. */
export function extraerBorrador(entrada: string): string | null {
  return BLOQUE_BORRADOR.exec(entrada)?.[1] ?? null;
}

/** 1332847 → "1,332,847"; conserva los decimales ("3181688.82" → "3,181,688.82"). */
export function formatearMiles(valor: number): string {
  const [entero, decimales] = String(valor).split(".");
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decimales ? `${conMiles}.${decimales}` : conMiles;
}

function formatear(valor: unknown, filtro: string | undefined, numeros: number[]): string {
  if (typeof valor === "number") {
    if (!numeros.includes(valor)) numeros.push(valor);
    return filtro === "miles" ? formatearMiles(valor) : String(valor);
  }
  if (valor === null || valor === undefined) return "sin dato";
  return String(valor);
}

/** Valor de `dominio.fila.columna` (se usa para los filtros con `@`). */
function valorDe(ruta: string, filas: FilasPorDominio): unknown {
  const [dom, idx, col] = ruta.split(".");
  const fila = filas[dom]?.[Number(idx)];
  if (!fila || !(col in fila)) throw new Error(`marcador @${ruta}: sin dato`);
  return fila[col];
}

export function contieneMarcadores(texto: string): boolean {
  return new RegExp(MARCADOR.source).test(texto);
}

export interface TextoInterpolado {
  texto: string;
  /** Valores numéricos que aportaron los marcadores, sin repetir y en orden de aparición. */
  numeros: number[];
}

/** Resuelve los marcadores de `plantilla`; lanza `Error` con el marcador que no se pudo resolver. */
export function interpolar(
  plantilla: string,
  contexto: { filas: FilasPorDominio; borrador: string | null },
): TextoInterpolado {
  const numeros: number[] = [];
  const texto = plantilla.replace(MARCADOR, (_todo, cuerpo: string) => {
    const [ruta, filtro] = cuerpo.split("|").map((x) => x.trim());
    if (ruta === "borrador") {
      if (contexto.borrador === null) throw new Error("marcador {{borrador}} sin borrador");
      return contexto.borrador;
    }
    const porFiltro = /^([a-z_]+)\[([a-z0-9_]+)=(.+?)\]\.([a-z0-9_]+)$/.exec(ruta);
    if (porFiltro) {
      const [, dom, columnaFiltro, crudo, columna] = porFiltro;
      const buscado = crudo.startsWith("@")
        ? String(valorDe(crudo.slice(1), contexto.filas))
        : crudo;
      const fila = contexto.filas[dom]?.find((f) => String(f[columnaFiltro]) === buscado);
      if (!fila) {
        throw new Error(`marcador {{${ruta}}}: no hay fila con ${columnaFiltro}=${buscado}`);
      }
      if (!(columna in fila)) throw new Error(`marcador {{${ruta}}}: no hay columna ${columna}`);
      return formatear(fila[columna], filtro, numeros);
    }
    const partes = ruta.split(".");
    const [dominio] = partes;
    const filas = contexto.filas[dominio];
    if (!filas) throw new Error(`marcador {{${ruta}}}: la entrada no trae filas de ${dominio}`);
    if (partes.length === 2 && partes[1] === "n") {
      numeros.push(filas.length);
      return String(filas.length);
    }
    if (partes.length !== 3 || !/^\d+$/.test(partes[1])) {
      throw new Error(`marcador {{${ruta}}} con forma inválida (dominio.fila.columna)`);
    }
    const fila = filas[Number(partes[1])];
    if (!fila) throw new Error(`marcador {{${ruta}}}: no hay fila ${partes[1]} en ${dominio}`);
    if (!(partes[2] in fila)) throw new Error(`marcador {{${ruta}}}: no hay columna ${partes[2]}`);
    return formatear(fila[partes[2]], filtro, numeros);
  });
  return { texto, numeros };
}

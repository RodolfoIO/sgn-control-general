// Grafo completo del asistente con los nodos reales (tarea F5-B4). Lo usan index.ts
// (`ASISTENTE_GRAFO=completo`) y las pruebas de extremo a extremo (e2e_flujo_test.ts), para
// que ambos recorran exactamente el mismo grafo.
//
// Dominios registrados: los tres del catálogo (Inventario F4-B4, Ingresos F4-A5, Eventos F4-C1).
// Un plan con varios dominios los ejecuta en paralelo el nodo `dominios` (D-010). Si un dominio
// del catálogo no tuviera agente registrado, un plan que lo incluya terminaría en ESCALAR
// ("dominio sin agente") en el paso del orquestador, sin ejecutar ningún dominio. Para registrar
// uno nuevo basta con añadirlo aquí.

import { analista } from "../agents/analista/nodo.ts";
import { comunicacionEntrada } from "../agents/comunicacion/nodo.ts";
import { comunicacionSalida } from "../agents/comunicacion-salida/nodo.ts";
import { agenteEventos } from "../agents/dominio-eventos/agente.ts";
import { agenteIngresos } from "../agents/dominio-ingresos/agente.ts";
import { agenteInventario } from "../agents/dominio-inventario/agente.ts";
import { orquestador } from "../agents/orquestador/nodo.ts";
import { crearGrafoAsistente } from "./transiciones.ts";
import type { AgenteDominio, ConfigAgentes, Dominio, Grafo } from "./types.ts";

/** Agentes de dominio disponibles: uno por dominio del catálogo. */
export const AGENTES_DOMINIO: Record<Dominio, AgenteDominio> = {
  inventario: agenteInventario,
  ingresos: agenteIngresos,
  eventos: agenteEventos,
};

export function crearGrafoCompleto(config: Pick<ConfigAgentes, "limites">): Grafo {
  return crearGrafoAsistente({
    nodos: {
      comunicacion_entrada: comunicacionEntrada,
      orquestador,
      analista,
      comunicacion_salida: comunicacionSalida,
    },
    agentesDominio: AGENTES_DOMINIO,
    limites: config.limites,
  });
}

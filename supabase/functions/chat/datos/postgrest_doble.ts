// Doble de PostgREST para pruebas (F4-C2): un `fetch` que responde a
// `POST /rest/v1/rpc/agentes_ejecutar_consulta` como lo haría PostgREST, con las filas de un
// ClienteRPC falso (fixtures del seed). Sirve para ejercitar el cliente REAL (`cliente.rpc.ts`:
// supabase-js, JWT del usuario, validación de la respuesta, clasificación de errores) sin base
// de datos ni Docker. Solo lo importan los *_test.ts.

import type { ClienteRPC } from "../flujo/types.ts";
import { ErrorConsulta, type TipoErrorConsulta } from "./errores.ts";
import { RPC_CONSULTA } from "./cliente.rpc.ts";

export interface PeticionPostgrest {
  url: URL;
  authorization: string | null;
  apikey: string | null;
  cuerpo: { dominio: string; sql: string } | null;
}

/** Cómo responde PostgREST a cada tipo de error de la RPC (códigos de datos/errores.ts). */
const ERRORES_HTTP: Record<TipoErrorConsulta, { status: number; code: string }> = {
  permiso: { status: 403, code: "42501" },
  timeout: { status: 500, code: "57014" },
  sql_invalido: { status: 400, code: "42601" },
  no_disponible: { status: 404, code: "PGRST202" },
  dominio_invalido: { status: 400, code: "P0001" },
  timeout_no_configurado: { status: 400, code: "P0001" },
  respuesta_invalida: { status: 500, code: "XX000" },
  red: { status: 500, code: "XX000" },
  desconocido: { status: 500, code: "XX000" },
};

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export function crearFetchPostgrest(
  backend: ClienteRPC,
): { fetch: typeof fetch; peticiones: PeticionPostgrest[] } {
  const peticiones: PeticionPostgrest[] = [];
  const f: typeof fetch = async (entrada, init) => {
    const req = entrada instanceof Request ? entrada : null;
    const headers = new Headers(init?.headers ?? req?.headers);
    const url = new URL(req ? req.url : String(entrada));
    const texto = init?.body ? String(init.body) : req ? await req.text() : "";
    const cuerpo = texto ? JSON.parse(texto) : null;
    peticiones.push({
      url,
      authorization: headers.get("Authorization"),
      apikey: headers.get("apikey"),
      cuerpo,
    });
    if (url.pathname !== `/rest/v1/rpc/${RPC_CONSULTA}` || !cuerpo) {
      return json({ code: "PGRST202", message: "función no encontrada" }, 404);
    }
    try {
      return json(await backend.ejecutar(cuerpo.dominio, cuerpo.sql));
    } catch (e) {
      if (!(e instanceof ErrorConsulta)) throw e;
      const { status, code } = ERRORES_HTTP[e.tipo];
      return json({ code, message: e.message, details: null, hint: null }, status);
    }
  };
  return { fetch: f, peticiones };
}

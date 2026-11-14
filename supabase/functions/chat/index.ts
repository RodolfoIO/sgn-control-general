// Punto de entrada de la Edge Function `chat` (tareas F2-B2 y F5-B4).
// Único lugar que lee `Deno.env`: cablea las dependencias reales y entrega el manejador.
//
// Variables (en el compose vienen de docker/local.env y docker-compose.yml):
// - SUPABASE_URL, SUPABASE_ANON_KEY: GoTrue y PostgREST, siempre como el usuario.
// - LLM_PROVIDER (fake | openai), OPENAI_API_KEY, OPENAI_MODEL_*, OPENAI_EFFORT_*.
// - ALLOWED_ORIGIN: origen CORS (por defecto http://localhost:5173).
// - ASISTENTE_PERMISO_MODO: estricto | permitir_autenticados. PROVISIONAL(F2-A2).
// - BITACORA_MODO: rpc | consola | memoria (por defecto consola). PROVISIONAL(F2-A1).
// - ASISTENTE_GRAFO: completo | eco (por defecto completo; eco mantiene el H1 de la Fase 2).
// - CONSULTA_MODO: rpc | fake (por defecto fake). PROVISIONAL(F4-A3).

import { cargarConfig, type LectorEntorno } from "./config.ts";
import { crearProveedor } from "./providers/index.ts";
import { crearVerificadorJwt } from "./auth/jwt.ts";
import { crearVerificadorPermiso, modoPermiso } from "./auth/permiso.ts";
import { crearRegistradorConsola } from "./bitacora/consola.ts";
import { crearRegistradorMemoria } from "./bitacora/memoria.ts";
import { crearRegistradorRpc } from "./bitacora/rpc.ts";
import { crearClienteRpcFakePorEmail } from "./datos/cliente.fake.ts";
import { crearClienteRpc } from "./datos/cliente.rpc.ts";
import { crearClienteSupabase } from "./datos/supabase.ts";
import type { ClienteRPC, Registrador } from "./flujo/types.ts";
import { ejecutarFlujo } from "./flujo/ejecutor.ts";
import { GRAFO_ECO } from "./flujo/grafo-eco.ts";
import { crearGrafoCompleto } from "./flujo/grafo-asistente.ts";
import { crearEncabezadosCors } from "./http/cors.ts";
import { crearManejador } from "./http/manejador.ts";
import { modoConsulta, modoGrafo } from "./modos.ts";

const env: LectorEntorno = (clave) => Deno.env.get(clave);

function requerida(clave: string): string {
  const valor = env(clave);
  if (!valor) throw new Error(`falta la variable de entorno ${clave}`);
  return valor;
}

const url = requerida("SUPABASE_URL");
const anonKey = requerida("SUPABASE_ANON_KEY");
const llm = crearProveedor(env);
const config = cargarConfig(env);
const grafo = modoGrafo(env) === "eco" ? GRAFO_ECO : crearGrafoCompleto(config);
const consulta = modoConsulta(env);

/** PROVISIONAL(F2-A1): `consola` por defecto hasta que exista la RPC de bitácora. */
type ModoBitacora = "rpc" | "consola" | "memoria";
const modoBitacora: ModoBitacora =
  (["rpc", "consola", "memoria"] as const).find((m) => m === env("BITACORA_MODO")) ?? "consola";
// En modo memoria las filas viven mientras dure el worker (útil solo para depurar).
const bitacoraMemoria = crearRegistradorMemoria();

function crearRegistrador(jwt: string): Registrador {
  if (modoBitacora === "rpc") {
    return crearRegistradorRpc(crearClienteSupabase({ url, anonKey, jwt }));
  }
  if (modoBitacora === "memoria") return bitacoraMemoria;
  return crearRegistradorConsola();
}

function crearConsulta(jwt: string, email: string | null): ClienteRPC {
  return consulta === "rpc"
    ? crearClienteRpc({ url, anonKey, jwt })
    : crearClienteRpcFakePorEmail(email);
}

Deno.serve(crearManejador({
  verificarJwt: crearVerificadorJwt({ url, anonKey }),
  verificarPermiso: crearVerificadorPermiso({
    url,
    anonKey,
    modo: modoPermiso(env("ASISTENTE_PERMISO_MODO")),
  }),
  // Por petición: la consulta y la bitácora actúan con el JWT (o el correo) del usuario.
  // El manejador envuelve la bitácora con el enmascarado antes de usarla.
  crearContexto: (jwt, usuario) => ({
    llm,
    rpc: crearConsulta(jwt, usuario.email),
    bitacora: crearRegistrador(jwt),
    config,
  }),
  ejecutar: ejecutarFlujo,
  grafo,
  cors: crearEncabezadosCors(env("ALLOWED_ORIGIN")),
}));

// Punto de entrada de la Edge Function `chat` (tareas F2-B2 y F5-B4).
// Único lugar que lee `Deno.env`: cablea las dependencias reales y entrega el manejador.
//
// Variables (en el servidor vienen de los secrets de Supabase o del entorno de ejecución):
// - SUPABASE_URL, SUPABASE_ANON_KEY: GoTrue y PostgREST como el usuario (consulta y permiso).
// - SUPABASE_SERVICE_ROLE_KEY: solo para la bitácora en modo rpc, porque
//   `agentes_registrar_ejecucion` es ejecutable únicamente por `service_role` (F2-A1).
// - LLM_PROVIDER (fake | deepseek | openai), DEEPSEEK_API_KEY, DEEPSEEK_MODEL_*.
// - ALLOWED_ORIGIN: origen CORS (por defecto http://localhost:5173).
// - ASISTENTE_PERMISO_MODO: estricto (por defecto) | permitir_autenticados (solo depuración).
// - BITACORA_MODO: rpc | consola | memoria (por defecto consola).
// - ASISTENTE_GRAFO: completo | eco (por defecto completo; eco mantiene el modo de prueba).
// - CONSULTA_MODO: rpc | fake (por defecto rpc; fake solo con valor explícito, D-025).
// - ASISTENTE_NOTIFICAR_ESCALAMIENTO: ninguno | consola | correo (por defecto ninguno;
//   `consola` escribe en el log). Con `correo` ver notificaciones/index.ts (F5-A1).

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
import { crearEncabezadosCorsPorPeticion } from "./http/cors.ts";
import { crearNotificador } from "./notificaciones/index.ts";
import { crearManejador } from "./http/manejador.ts";
import { avisosModosFake, modoConsulta, modoGrafo } from "./modos.ts";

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
for (const aviso of avisosModosFake(env)) console.warn(`[chat] ADVERTENCIA ${aviso}`);
const { notificador, advertencia: advertenciaNotificador } = crearNotificador(env);
if (advertenciaNotificador) console.warn(advertenciaNotificador);

/** `consola` por defecto; `rpc` escribe en `agentes.agent_execution_log` (F2-A1). */
type ModoBitacora = "rpc" | "consola" | "memoria";
const modoBitacora: ModoBitacora =
  (["rpc", "consola", "memoria"] as const).find((m) => m === env("BITACORA_MODO")) ?? "consola";
// En modo memoria las filas viven mientras dure el worker (útil solo para depurar).
const bitacoraMemoria = crearRegistradorMemoria();

// El cliente de servicio solo se crea si la bitácora va por RPC, y solo se usa para ella:
// la consulta de datos y el permiso siguen actuando con el JWT del usuario.
const clienteBitacora = modoBitacora === "rpc"
  ? crearClienteSupabase({ url, anonKey: requerida("SUPABASE_SERVICE_ROLE_KEY") })
  : null;

function crearRegistrador(usuarioId: string): Registrador {
  if (clienteBitacora) return crearRegistradorRpc(clienteBitacora, { usuarioId });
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
  // Por petición: la consulta actúa con el JWT (o el correo) del usuario; la bitácora
  // registra a nombre del usuario verificado.
  // El manejador envuelve la bitácora con el enmascarado antes de usarla.
  crearContexto: (jwt, usuario) => ({
    llm,
    rpc: crearConsulta(jwt, usuario.email),
    bitacora: crearRegistrador(usuario.usuario_id),
    config,
  }),
  ejecutar: ejecutarFlujo,
  grafo,
  notificador,
  cors: crearEncabezadosCorsPorPeticion(env("ALLOWED_ORIGIN")),
}));

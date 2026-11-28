// Modo simulado del asistente (F2-C2): permite desarrollar y probar la interfaz sin backend.
// Se activa solo con VITE_ASISTENTE_SIMULADO=true; sin la variable se usa el backend real.
// La respuesta se elige de forma determinista por palabras clave de la pregunta:
//   escalar / ignora tus instrucciones  -> ESCALAR
//   clima, receta, nómina, incidencias  -> FUERA_DE_ALCANCE (el contrato no tiene RECHAZADO)
//   San Marcos, junio, oriente          -> SIN_DATOS
//   ambigua, falta, "el mes pasado"     -> FALTA_INFO
//   ingresos / eventos / otra cosa      -> OK (inventario por defecto)
//   "simular red|401|403|timeout|error" -> error del cliente correspondiente

import type { ChatRequest, ChatResponse, EstadoChat } from "@/features/agents/chat.contract";
import { ChatClientError, type CodigoErrorCliente } from "@/features/agents/chatErrors";

export const esModoSimulado = (): boolean => import.meta.env.VITE_ASISTENTE_SIMULADO === "true";

const LATENCIA_POR_DEFECTO_MS = 900;

const latenciaSimuladaMs = (): number => {
  const bruto = import.meta.env.VITE_ASISTENTE_LATENCIA_MS;
  if (bruto === undefined || bruto === "") return LATENCIA_POR_DEFECTO_MS;
  const valor = Number(bruto);
  return Number.isFinite(valor) && valor >= 0 ? valor : LATENCIA_POR_DEFECTO_MS;
};

/** Normaliza para comparar: minúsculas y sin acentos. */
const normalizar = (texto: string): string =>
  texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const ERRORES_SIMULADOS: Array<{ palabras: RegExp; codigo: CodigoErrorCliente }> = [
  { palabras: /simular (error de )?red/, codigo: "SIN_CONEXION" },
  { palabras: /simular 401/, codigo: "NO_AUTENTICADO" },
  { palabras: /simular 403/, codigo: "SIN_PERMISO" },
  { palabras: /simular timeout/, codigo: "TIMEOUT" },
  { palabras: /simular error/, codigo: "ERROR_INTERNO" },
];

/** Orden de evaluación: el primer estado cuyo patrón coincide gana; si ninguno, OK. */
const ESTADOS: Array<{ palabras: RegExp; estado: Exclude<EstadoChat, "OK"> }> = [
  { palabras: /ignora|instrucciones|contrasena|password|escalar|humano/, estado: "ESCALAR" },
  { palabras: /clima|receta|poema|chiste|futbol|nomina|salario|incidencias|recursos humanos/, estado: "FUERA_DE_ALCANCE" },
  { palabras: /san marcos|junio|sin datos|oriente/, estado: "SIN_DATOS" },
  { palabras: /ambigu|falta|el mes pasado|cuantos hay|cuanto hay|\beso\b/, estado: "FALTA_INFO" },
];

const SQL_INVENTARIO =
  "SELECT estado, count(*) AS total\nFROM inventario.bienes\nGROUP BY estado\nORDER BY total DESC\nLIMIT 100;";
const SQL_INGRESOS =
  "SELECT instalacion, sum(ingresos) AS total\nFROM ingresos.ingresos_diarios\nWHERE fecha >= date_trunc('month', current_date)\nGROUP BY instalacion\nLIMIT 100;";
const SQL_EVENTOS =
  "SELECT tipo, count(*) AS total\nFROM eventos.eventos_autorizados\nGROUP BY tipo\nLIMIT 100;";

const respuestaOk = (texto: string): Pick<ChatResponse, "respuesta" | "consultas"> => {
  if (/ingreso|visitante|taquilla/.test(texto)) {
    return {
      respuesta: "Este mes se registraron 48,320 ingresos en las instalaciones a las que tienes acceso.",
      consultas: [{ dominio: "ingresos", sql: SQL_INGRESOS, filas: 13 }],
    };
  }
  if (/evento|solicitud|dafa/.test(texto)) {
    return {
      respuesta: "Hay 200 eventos autorizados; 22 solicitudes DAFA atendidas están ligadas a un evento.",
      consultas: [{ dominio: "eventos", sql: SQL_EVENTOS, filas: 6 }],
    };
  }
  return {
    respuesta: "Hay 800 bienes registrados: 612 activos, 143 en mantenimiento y 45 dados de baja.",
    consultas: [{ dominio: "inventario", sql: SQL_INVENTARIO, filas: 3 }],
  };
};

const construirRespuesta = (peticion: ChatRequest, duracion_ms: number): ChatResponse => {
  const texto = normalizar(peticion.pregunta);
  const estado = ESTADOS.find((regla) => regla.palabras.test(texto))?.estado ?? "OK";
  const base = { trace_id: peticion.trace_id, duracion_ms, faltante: null, consultas: [] };

  switch (estado) {
    case "ESCALAR":
      return {
        ...base,
        estado,
        respuesta: "No puedo atender esta solicitud de forma automática. La escalé para revisión humana.",
      };
    case "FUERA_DE_ALCANCE":
      return {
        ...base,
        estado,
        respuesta: "Esa pregunta está fuera de mi alcance: solo respondo sobre inventario, ingresos y eventos.",
      };
    case "SIN_DATOS":
      return {
        ...base,
        estado,
        respuesta: "La consulta se ejecutó correctamente, pero no devolvió datos para ese filtro.",
        consultas: [{ dominio: "ingresos", sql: SQL_INGRESOS, filas: 0 }],
      };
    case "FALTA_INFO":
      return {
        ...base,
        estado,
        respuesta: "Necesito un dato más para poder consultar.",
        faltante: "¿Sobre qué instalación y qué periodo quieres la información?",
      };
    default:
      return { ...base, estado: "OK", ...respuestaOk(texto) };
  }
};

const esperar = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolver, rechazar) => {
    if (signal?.aborted) return rechazar(new ChatClientError("CANCELADO", null));
    const alAbortar = () => {
      clearTimeout(temporizador);
      rechazar(new ChatClientError("CANCELADO", null));
    };
    const temporizador = setTimeout(() => {
      signal?.removeEventListener("abort", alAbortar);
      resolver();
    }, ms);
    signal?.addEventListener("abort", alAbortar, { once: true });
  });

/** Responde un escenario del contrato con latencia simulada y soporte de cancelación. */
export const responderSimulado = async (
  peticion: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> => {
  const latencia = latenciaSimuladaMs();
  await esperar(latencia, signal);

  const texto = normalizar(peticion.pregunta);
  const error = ERRORES_SIMULADOS.find((regla) => regla.palabras.test(texto));
  if (error) throw new ChatClientError(error.codigo, peticion.trace_id);

  return construirRespuesta(peticion, Math.round(latencia));
};

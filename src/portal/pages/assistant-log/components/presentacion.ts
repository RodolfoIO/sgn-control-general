import type { EstadoRegistro } from "@/interfaces/agents/bitacora.interface";

export const ESTADOS: Record<EstadoRegistro, { texto: string; className: string }> = {
  OK: { texto: "Respondida", className: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100" },
  FALTA_INFO: { texto: "Falta información", className: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100" },
  SIN_DATOS: { texto: "Sin datos", className: "bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100" },
  ESCALAR: { texto: "Escalada", className: "bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100" },
  RECHAZADO: { texto: "Fuera de alcance", className: "bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-100" },
  ERROR: { texto: "Error", className: "bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100" },
};

const AGENTES: Record<string, string> = {
  comunicacion_entrada: "Filtro de alcance",
  orquestador: "Orquestador",
  dominios: "Ejecución de dominios",
  dominio_inventario: "Agente de inventario",
  dominio_ingresos: "Agente de ingresos",
  dominio_eventos: "Agente de eventos",
  analista: "Analista",
  verificador: "Verificador de cifras",
  comunicacion_salida: "Redacción de la respuesta",
  flujo: "Cierre del flujo",
  eco: "Eco",
};

export const nombreAgente = (agente: string) => AGENTES[agente] ?? agente;

export const formatoDuracion = (ms: number | null) => {
  if (ms === null) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
};

export const formatoNumero = (valor: number) => valor.toLocaleString("es-GT");

export const formatoFecha = (fecha: Date) =>
  fecha.toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short" });

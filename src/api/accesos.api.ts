import type {
  Acceso,
  AccesoCatalogos,
  AccesoFormInput,
} from "@/interfaces/buttonAccess.interface";
import { supabase } from "@/supabase/client";

const toStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

export const fetchAccesos = async (): Promise<Acceso[]> => {
  const { data, error } = await supabase.rpc("accesos_listar");

  if (error) throw error;

  return Array.isArray(data) ? (data as Acceso[]) : [];
};

export const fetchAccesosCatalogos = async (): Promise<AccesoCatalogos> => {
  const { data, error } = await supabase.rpc("accesos_catalogos");

  if (error) throw error;
  if (!data || typeof data !== "object") {
    throw new Error("No se pudieron cargar los catálogos de accesos.");
  }

  const payload = data as Record<string, unknown>;

  return {
    roles: toStringArray(payload.roles),
    areas: toStringArray(payload.areas),
    coordinaciones: toStringArray(payload.coordinaciones),
  };
};

export const saveAcceso = async (input: AccesoFormInput): Promise<void> => {
  const { error } = await supabase.rpc("accesos_guardar", {
    p_datos: input,
  });

  if (error) throw error;
};

export const deleteAcceso = async (id: string): Promise<void> => {
  const { error } = await supabase.rpc("accesos_eliminar", { p_id: id });

  if (error) throw error;
};

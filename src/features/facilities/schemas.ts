import { z } from "zod";

import {
  GUATEMALA_DEPARTMENTS,
  type GuatemalaDepartment,
} from "@/constants/departments";
import type { FacilityFormInput } from "@/interfaces/facilities.interface";

const isHttpsUrl = (value: string) => {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const optionalUrl = z
  .string()
  .trim()
  .max(2048, "El enlace no puede exceder 2048 caracteres.")
  .refine(isHttpsUrl, "Ingrese una URL HTTPS válida.");

const optionalDate = z
  .string()
  .refine(
    (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value),
    "Ingrese una fecha válida.",
  );

export const facilityFormSchema = z
  .object({
    nombre_instalacion: z
      .string()
      .trim()
      .min(2, "El nombre debe tener al menos 2 caracteres.")
      .max(160, "El nombre no puede exceder 160 caracteres."),
    direccion: z
      .string()
      .trim()
      .max(500, "La dirección no puede exceder 500 caracteres."),
    municipio: z
      .string()
      .trim()
      .max(120, "El municipio no puede exceder 120 caracteres."),
    departamento: z
      .string()
      .trim()
      .refine(
        (value) =>
          !value ||
          GUATEMALA_DEPARTMENTS.includes(value as GuatemalaDepartment),
        "Seleccione un departamento válido.",
      ),
    region_id: z.string().uuid("Seleccione una región."),
    tipo_instalacion_id: z.string().uuid("Seleccione un tipo de instalación."),
    administrador: z
      .string()
      .trim()
      .max(200, "El administrador no puede exceder 200 caracteres."),
    telefono_instalacion: z
      .string()
      .trim()
      .max(50, "El teléfono no puede exceder 50 caracteres."),
    areas_deportivas: z
      .array(
        z
          .string()
          .trim()
          .min(1, "El área no puede estar vacía.")
          .max(80, "Cada área puede tener máximo 80 caracteres."),
      )
      .max(50, "No se pueden registrar más de 50 áreas deportivas."),
    es_sede_regional: z.boolean(),
    usufructo_inicio: optionalDate,
    usufructo_fin: optionalDate,
    es_propiedad_cdag: z.boolean(),
    url_ubicacion: optionalUrl,
    url_imagen: optionalUrl,
  })
  .superRefine((value, context) => {
    if (
      value.usufructo_inicio &&
      value.usufructo_fin &&
      value.usufructo_fin < value.usufructo_inicio
    ) {
      context.addIssue({
        code: "custom",
        message: "La fecha final debe ser igual o posterior a la inicial.",
        path: ["usufructo_fin"],
      });
    }
  });

export type FacilityFormValues = z.output<typeof facilityFormSchema>;

const nullable = (value: string) => {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const deduplicateAreas = (areas: string[]) => {
  const seen = new Set<string>();

  return areas.reduce<string[]>((result, area) => {
    const cleaned = area.trim().replace(/\s+/g, " ");
    const normalized = cleaned.toLocaleLowerCase("es");
    if (!normalized || seen.has(normalized)) return result;
    seen.add(normalized);
    result.push(cleaned);
    return result;
  }, []);
};

export const toFacilityFormInput = (
  values: FacilityFormValues,
  id: string | null,
): FacilityFormInput => ({
  id,
  nombre_instalacion: values.nombre_instalacion.trim(),
  direccion: nullable(values.direccion),
  municipio: nullable(values.municipio),
  departamento: nullable(values.departamento),
  region_id: values.region_id,
  tipo_instalacion_id: values.tipo_instalacion_id,
  administrador: nullable(values.administrador),
  telefono_instalacion: nullable(values.telefono_instalacion),
  areas_deportivas: deduplicateAreas(values.areas_deportivas),
  es_sede_regional: values.es_sede_regional,
  usufructo_inicio: nullable(values.usufructo_inicio),
  usufructo_fin: nullable(values.usufructo_fin),
  es_propiedad_cdag: values.es_propiedad_cdag,
  url_ubicacion: nullable(values.url_ubicacion),
  url_imagen: nullable(values.url_imagen),
});

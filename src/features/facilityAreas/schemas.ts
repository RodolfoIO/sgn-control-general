import { z } from "zod";

import type {
  AreaElementInput,
  FacilityAreaInput,
} from "@/interfaces/facilityAreas.interface";

const optionalPositiveNumber = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => !value || (Number.isFinite(Number(value)) && Number(value) > 0), message);

export const facilityAreaFormSchema = z.object({
  area_padre_id: z.string().uuid().or(z.literal("")),
  tipo_area_id: z.string().uuid("Seleccione un tipo de área."),
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(160, "El nombre no puede exceder 160 caracteres."),
  notas: z.string().trim().max(2000, "Las notas no pueden exceder 2000 caracteres."),
  deportes_ids: z.array(z.number().int().positive()),
});

export type FacilityAreaFormValues = z.output<typeof facilityAreaFormSchema>;

export const toFacilityAreaInput = (
  values: FacilityAreaFormValues,
  id: string | null,
  instalacionId: string,
): FacilityAreaInput => ({
  id,
  instalacion_id: instalacionId,
  area_padre_id: values.area_padre_id || null,
  tipo_area_id: values.tipo_area_id,
  nombre: values.nombre.trim().replace(/\s+/g, " "),
  notas: values.notas.trim() || null,
  deportes_ids: [...new Set(values.deportes_ids)],
});

export const areaElementFormSchema = z.object({
  tipo_elemento_id: z.string().uuid("Seleccione un elemento."),
  cantidad: z
    .number()
    .int("La cantidad debe ser entera.")
    .positive("La cantidad debe ser mayor que cero."),
  potencia_watts: optionalPositiveNumber("La potencia debe ser mayor que cero."),
  largo_m: optionalPositiveNumber("El largo debe ser mayor que cero."),
  ancho_m: optionalPositiveNumber("El ancho debe ser mayor que cero."),
  codigo_insumo: z.string().trim().max(80, "El código de insumo no puede exceder 80 caracteres."),
  codigo_presentacion: z.string().trim().max(80, "El código de presentación no puede exceder 80 caracteres."),
  notas: z.string().trim().max(2000, "Las notas no pueden exceder 2000 caracteres."),
});

export type AreaElementFormValues = z.output<typeof areaElementFormSchema>;

const optionalNumber = (value: string) => {
  const trimmed = value.trim();
  return trimmed ? Number(trimmed) : null;
};

export const toAreaElementInput = (
  values: AreaElementFormValues,
  id: string | null,
  areaId: string,
): AreaElementInput => ({
  id,
  area_id: areaId,
  tipo_elemento_id: values.tipo_elemento_id,
  cantidad: values.cantidad,
  potencia_watts: optionalNumber(values.potencia_watts),
  largo_m: optionalNumber(values.largo_m),
  ancho_m: optionalNumber(values.ancho_m),
  codigo_insumo: values.codigo_insumo.trim() || null,
  codigo_presentacion: values.codigo_presentacion.trim() || null,
  notas: values.notas.trim() || null,
});

export const elementTypeFormSchema = z.object({
  subcategoria_id: z.string().uuid("Seleccione una subcategoría."),
  aplicacion_arquitectonica: z.enum(["piso", "pared", "techo", "otro"]).or(z.literal("")),
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(160, "El nombre no puede exceder 160 caracteres."),
});

export type ElementTypeFormValues = z.output<typeof elementTypeFormSchema>;

export const elementSubcategoryFormSchema = z.object({
  categoria_id: z.string().uuid("Seleccione una categoría."),
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(160, "El nombre no puede exceder 160 caracteres."),
});

export type ElementSubcategoryFormValues = z.output<typeof elementSubcategoryFormSchema>;

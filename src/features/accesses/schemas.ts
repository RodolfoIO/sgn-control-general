import { z } from "zod";

import type {
  Acceso,
  AccesoFormInput,
} from "@/interfaces/buttonAccess.interface";
import { normalizeWhitespace } from "@/helpers/normalizeWhitespace";
import { isSafeHttpUrl } from "@/lib/isSafeHttpUrl";

export const ACCESO_LIMITS = {
  nombre: 160,
  enlace: 2048,
  coordinacion: 120,
  etiqueta: 40,
  etiquetas: 20,
  roles: 100,
  areas: 100,
} as const;

const deduplicate = (values: string[]) => {
  const seen = new Set<string>();

  return values.reduce<string[]>((result, value) => {
    const cleaned = normalizeWhitespace(value);
    const normalized = cleaned.toLocaleLowerCase("es");
    if (!normalized || seen.has(normalized)) return result;
    seen.add(normalized);
    result.push(cleaned);
    return result;
  }, []);
};

const normalizeText = (value: string) => normalizeWhitespace(value);

const textField = (
  min: number,
  max: number,
  minMessage: string,
  maxMessage: string,
) =>
  z
    .string()
    .transform(normalizeText)
    .pipe(z.string().min(min, minMessage).max(max, maxMessage));

const tagSchema = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, "La etiqueta no puede estar vacía.")
      .max(ACCESO_LIMITS.etiqueta, "Cada etiqueta puede tener máximo 40 caracteres."),
  );

const selectionSchema = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, "La selección no puede estar vacía.")
      .max(120, "La selección no puede exceder 120 caracteres."),
  );

const tagsSchema = z
  .array(tagSchema)
  .transform(deduplicate)
  .pipe(
    z
      .array(tagSchema)
      .max(
        ACCESO_LIMITS.etiquetas,
        "No se pueden registrar más de 20 etiquetas.",
      ),
  );

const selectionListSchema = (message: string, max: number) =>
  z
    .array(selectionSchema)
    .transform(deduplicate)
    .pipe(z.array(selectionSchema).max(max, message));

export const accesoFormSchema = z.object({
  nombre: textField(
    2,
    ACCESO_LIMITS.nombre,
    "El nombre debe tener al menos 2 caracteres.",
    "El nombre no puede exceder 160 caracteres.",
  ),
  enlace: z
    .string()
    .trim()
    .max(
      ACCESO_LIMITS.enlace,
      "El enlace no puede exceder 2048 caracteres.",
    )
    .refine((value) => value.length > 0, "El enlace es obligatorio.")
    .refine(isSafeHttpUrl, "Ingrese una URL HTTP o HTTPS válida."),
  coordinacion: textField(
    2,
    ACCESO_LIMITS.coordinacion,
    "La coordinación debe tener al menos 2 caracteres.",
    "La coordinación no puede exceder 120 caracteres.",
  ),
  etiquetas: tagsSchema,
  roles_autorizados: selectionListSchema(
    "La cantidad de roles seleccionados no es válida.",
    ACCESO_LIMITS.roles,
  ),
  areas_autorizadas: selectionListSchema(
    "La cantidad de áreas seleccionadas no es válida.",
    ACCESO_LIMITS.areas,
  ),
});

export type AccesoFormValues = z.output<typeof accesoFormSchema>;

export const toAccesoFormValues = (acceso: Acceso | null): AccesoFormValues => ({
  nombre: normalizeText(acceso?.nombre ?? ""),
  enlace: (acceso?.enlace ?? "").trim(),
  coordinacion: normalizeText(acceso?.coordinacion ?? ""),
  etiquetas: deduplicate(acceso?.etiquetas ?? []),
  roles_autorizados: deduplicate(acceso?.roles_autorizados ?? []),
  areas_autorizadas: deduplicate(acceso?.areas_autorizadas ?? []),
});

export const toAccesoFormInput = (
  values: AccesoFormValues,
  id: string | null,
): AccesoFormInput => ({
  id,
  nombre: normalizeText(values.nombre),
  enlace: values.enlace.trim(),
  coordinacion: normalizeText(values.coordinacion),
  etiquetas: deduplicate(values.etiquetas),
  roles_autorizados: deduplicate(values.roles_autorizados),
  areas_autorizadas: deduplicate(values.areas_autorizadas),
});

import { z } from "zod";

import type {
  MaintenanceFinalizeInput,
  MaintenanceProgramacionInput,
  MaintenanceReassignInput,
  MaintenanceWorkInput,
} from "@/interfaces/functionalMaintenance.interface";

const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, " ");

export const ONEDRIVE_URL_PATTERN =
  /^https:\/\/([a-z0-9-]+\.)*(1drv\.ms|onedrive\.live\.com|sharepoint\.com)(\/|$)/i;

export const maintenanceWorkFormSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(160, "El nombre no puede exceder 160 caracteres."),
  descripcion: z
    .string()
    .trim()
    .max(2000, "La descripción no puede exceder 2000 caracteres."),
  tipo_elemento_id: z.string().uuid("Seleccione un tipo de elemento."),
});

export type MaintenanceWorkFormValues = z.output<typeof maintenanceWorkFormSchema>;

export const toMaintenanceWorkInput = (
  values: MaintenanceWorkFormValues,
  id: string | null,
): MaintenanceWorkInput => ({
  id,
  nombre: collapseSpaces(values.nombre),
  descripcion: values.descripcion.trim() || null,
  tipo_elemento_id: values.tipo_elemento_id,
});

export const maintenanceProgramacionFormSchema = z
  .object({
    instalacion_id: z.string().uuid("Seleccione una instalación."),
    trabajo_id: z.string().uuid("Seleccione un trabajo de mantenimiento."),
    responsable_id: z.string().uuid("Seleccione un responsable."),
    fecha_inicio: z.string().min(1, "La fecha de inicio es obligatoria."),
    fecha_fin: z.string().min(1, "La fecha de finalización es obligatoria."),
    observaciones: z
      .string()
      .trim()
      .max(3000, "Las observaciones no pueden exceder 3000 caracteres."),
    areas_ids: z.array(z.string().uuid()).min(1, "Seleccione al menos un área."),
  })
  .refine(
    (values) =>
      !values.fecha_inicio ||
      !values.fecha_fin ||
      values.fecha_fin >= values.fecha_inicio,
    {
      message:
        "La fecha de finalización debe ser igual o posterior a la fecha de inicio.",
      path: ["fecha_fin"],
    },
  );

export type MaintenanceProgramacionFormValues = z.output<
  typeof maintenanceProgramacionFormSchema
>;

export const toMaintenanceProgramacionInput = (
  values: MaintenanceProgramacionFormValues,
  id: string | null,
): MaintenanceProgramacionInput => ({
  id,
  instalacion_id: values.instalacion_id,
  trabajo_id: values.trabajo_id,
  responsable_id: values.responsable_id,
  fecha_inicio: values.fecha_inicio,
  fecha_fin: values.fecha_fin,
  observaciones: values.observaciones.trim() || null,
  areas_ids: [...new Set(values.areas_ids)],
});

export const maintenanceFinalizeFormSchema = z.object({
  descripcion: z
    .string()
    .trim()
    .min(1, "Describa el trabajo realizado.")
    .max(3000, "La descripción no puede exceder 3000 caracteres."),
  evidencia_url: z
    .string()
    .trim()
    .min(1, "Ingrese el enlace de evidencia en OneDrive.")
    .refine(
      (value) => ONEDRIVE_URL_PATTERN.test(value),
      "Ingrese un enlace válido de OneDrive (1drv.ms, onedrive.live.com o sharepoint.com).",
    ),
});

export type MaintenanceFinalizeFormValues = z.output<
  typeof maintenanceFinalizeFormSchema
>;

export const toMaintenanceFinalizeInput = (
  values: MaintenanceFinalizeFormValues,
  id: string,
): MaintenanceFinalizeInput => ({
  id,
  descripcion: values.descripcion.trim(),
  evidencia_url: values.evidencia_url.trim(),
});

export const maintenanceReassignFormSchema = z.object({
  responsable_id: z.string().uuid("Seleccione un responsable."),
  motivo: z.string().trim().max(500, "El motivo no puede exceder 500 caracteres."),
});

export type MaintenanceReassignFormValues = z.output<
  typeof maintenanceReassignFormSchema
>;

export const toMaintenanceReassignInput = (
  values: MaintenanceReassignFormValues,
  id: string,
): MaintenanceReassignInput => ({
  id,
  responsable_id: values.responsable_id,
  motivo: values.motivo.trim() || null,
});

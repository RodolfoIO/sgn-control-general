import { z } from "zod";

export const newReportSchema = z.object({
  viatico_id: z.string().min(1, "Seleccione un viático"),
  instalaciones: z
    .array(z.string())
    .min(1, "Seleccione al menos una instalación"),
});

export type NewReportForm = z.infer<typeof newReportSchema>;
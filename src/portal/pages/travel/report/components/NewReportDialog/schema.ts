import { z } from "zod";

export const newReportSchema = z.object({
  anio: z.string(),
  viatico_id: z.string().min(1, "Seleccione un viático"),
  colaborador_id: z.string(),
});

export type NewReportForm = z.infer<typeof newReportSchema>;
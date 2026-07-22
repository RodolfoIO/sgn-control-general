import { z } from "zod";

export const newReportSchema = z
  .object({
    anio: z.string(),
    viatico_id: z.string().min(1),
    colaborador_id: z.string(),
    fecha_inicio: z.string().optional(),
    fecha_fin: z.string().optional(),
    destino: z.array(z.string()),
  })
  .refine(
    (data) => data.fecha_inicio && data.fecha_fin,
    {
      message: "Debe seleccionar las fechas.",
      path: ["fecha_inicio"],
    }
  );

export type NewReportForm = z.infer<typeof newReportSchema>;
import { z } from "zod";

export const newReportSchema = z
  .object({
    anio: z.string(),
    viatico_id: z.string().min(1),
    colaborador_id: z.string(),
    fecha_inicio: z.string().optional(),
    fecha_fin: z.string().optional(),
    justificacion: z.string(),
    destino: z.array(z.string()),
  })
  .refine(
    (data) => {
      if (data.viatico_id !== "sin viatico") return true;
  
      return !!data.fecha_inicio && !!data.fecha_fin;
    },
    {
      message: "Debe seleccionar las fechas.",
      path: ["fecha_inicio"],
    }
  );

export type NewReportForm = z.infer<typeof newReportSchema>;
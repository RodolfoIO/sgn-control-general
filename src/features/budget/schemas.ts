import { z } from "zod";

import type {
  BudgetRecord,
  BudgetRecordInput,
  BudgetRecordType,
} from "@/interfaces/budgetInfo.response";

export type BudgetFormState = Record<string, string | boolean>;
export type BudgetFormErrors = Record<string, string>;

const requiredText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} es obligatorio.`)
    .max(max, `${label} no puede exceder ${max} caracteres.`);

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} no puede exceder ${max} caracteres.`);

const year = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "Ingrese un año de cuatro dígitos.")
  .refine((value) => {
    const parsed = Number(value);
    return parsed >= 1900 && parsed <= 2200;
  }, "El año debe estar entre 1900 y 2200.");

const amount = z
  .string()
  .trim()
  .regex(/^-?\d+(?:\.\d{1,2})?$/, "Ingrese un monto con máximo dos decimales.");

const date = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingrese una fecha válida.")
  .refine(
    (value) => !Number.isNaN(new Date(`${value}T00:00:00`).getTime()),
    "Ingrese una fecha válida.",
  );

const presupuestoAsignadoSchema = z.object({
  anio: year,
  presupuesto: amount,
  documento: requiredText(250, "El documento"),
  fecha: date,
});

const trasladoFondoSchema = z.object({
  traslado: requiredText(250, "El traslado"),
  fecha: date,
  monto: amount,
  descripcion: optionalText(2000, "La descripción"),
});

const compromisoSchema = z.object({
  anio: year,
  compromiso: requiredText(300, "El compromiso"),
  monto: amount,
});

const estadoRequisicionSchema = z.object({
  estado_pedido: requiredText(180, "El estado de pedido"),
  estado_general: requiredText(180, "El estado general"),
  codificado: z.boolean(),
});

const categoriaGastoSchema = z.object({
  numero_gasto: requiredText(180, "El número de gasto"),
  tipo_gasto: requiredText(180, "El tipo de gasto"),
});

const estadoValeSchema = z.object({
  estado_vale: requiredText(180, "El estado de vale"),
  estado_general: requiredText(180, "El estado general"),
});

const estadoViaticoSchema = z.object({
  estado_viatico: requiredText(180, "El estado de viático"),
  estado_general: requiredText(180, "El estado general"),
});

export const emptyBudgetForm = (tipo: BudgetRecordType): BudgetFormState => {
  if (tipo === "presupuesto_asignado") {
    return {
      anio: String(new Date().getFullYear()),
      presupuesto: "",
      documento: "",
      fecha: "",
    };
  }
  if (tipo === "traslado_fondo") {
    return { traslado: "", fecha: "", monto: "", descripcion: "" };
  }
  if (tipo === "compromiso") {
    return { anio: String(new Date().getFullYear()), compromiso: "", monto: "" };
  }
  if (tipo === "estado_requisicion") {
    return {
      estado_pedido: "",
      estado_general: "",
      codificado: false,
    };
  }
  if (tipo === "categoria_gasto") {
    return { numero_gasto: "", tipo_gasto: "" };
  }
  if (tipo === "estado_vale") {
    return { estado_vale: "", estado_general: "" };
  }
  return { estado_viatico: "", estado_general: "" };
};

export const budgetRecordToForm = (
  tipo: BudgetRecordType,
  record: BudgetRecord,
): BudgetFormState => {
  if (tipo === "presupuesto_asignado" && "documento" in record) {
    return {
      anio: String(record.anio),
      presupuesto: String(record.presupuesto),
      documento: record.documento,
      fecha: record.fecha,
    };
  }
  if (tipo === "traslado_fondo" && "traslado" in record) {
    return {
      traslado: record.traslado,
      fecha: record.fecha,
      monto: String(record.monto),
      descripcion: record.descripcion,
    };
  }
  if (tipo === "compromiso" && "compromiso" in record) {
    return {
      anio: String(record.anio),
      compromiso: record.compromiso,
      monto: String(record.monto),
    };
  }
  if (tipo === "estado_requisicion" && "estado_pedido" in record) {
    return {
      estado_pedido: record.estado_pedido,
      estado_general: record.estado_general,
      codificado: record.codificado,
    };
  }
  if (tipo === "categoria_gasto" && "numero_gasto" in record) {
    return {
      numero_gasto: record.numero_gasto,
      tipo_gasto: record.tipo_gasto,
    };
  }
  if (tipo === "estado_vale" && "estado_vale" in record) {
    return {
      estado_vale: record.estado_vale,
      estado_general: record.estado_general,
    };
  }
  if (tipo === "estado_viatico" && "estado_viatico" in record) {
    return {
      estado_viatico: record.estado_viatico,
      estado_general: record.estado_general,
    };
  }
  return emptyBudgetForm(tipo);
};

export const validateBudgetForm = (
  tipo: BudgetRecordType,
  values: BudgetFormState,
):
  | { success: true; datos: BudgetRecordInput }
  | { success: false; errors: BudgetFormErrors } => {
  if (tipo === "presupuesto_asignado") {
    const parsed = presupuestoAsignadoSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        anio: Number(parsed.data.anio),
        presupuesto: Number(parsed.data.presupuesto),
        documento: parsed.data.documento,
        fecha: parsed.data.fecha,
      },
    };
  }
  if (tipo === "traslado_fondo") {
    const parsed = trasladoFondoSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        traslado: parsed.data.traslado,
        fecha: parsed.data.fecha,
        monto: Number(parsed.data.monto),
        descripcion: parsed.data.descripcion,
      },
    };
  }
  if (tipo === "compromiso") {
    const parsed = compromisoSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        anio: Number(parsed.data.anio),
        compromiso: parsed.data.compromiso,
        monto: Number(parsed.data.monto),
      },
    };
  }
  if (tipo === "estado_requisicion") {
    const parsed = estadoRequisicionSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        estado_pedido: parsed.data.estado_pedido,
        estado_general: parsed.data.estado_general,
        codificado: parsed.data.codificado,
      },
    };
  }
  if (tipo === "categoria_gasto") {
    const parsed = categoriaGastoSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        numero_gasto: parsed.data.numero_gasto,
        tipo_gasto: parsed.data.tipo_gasto,
      },
    };
  }
  if (tipo === "estado_vale") {
    const parsed = estadoValeSchema.safeParse(values);
    if (!parsed.success) return validationFailure(parsed.error);
    return {
      success: true,
      datos: {
        estado_vale: parsed.data.estado_vale,
        estado_general: parsed.data.estado_general,
      },
    };
  }
  const parsed = estadoViaticoSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error);
  return {
    success: true,
    datos: {
      estado_viatico: parsed.data.estado_viatico,
      estado_general: parsed.data.estado_general,
    },
  };
};

const validationFailure = (error: z.ZodError) => {
  const errors: BudgetFormErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return { success: false, errors } as const;
};

export const budgetTypeLabels: Record<BudgetRecordType, string> = {
  presupuesto_asignado: "Presupuesto asignado",
  traslado_fondo: "Traslado de fondos",
  compromiso: "Compromiso",
  estado_requisicion: "Estado de requisición",
  categoria_gasto: "Categoría de gasto",
  estado_vale: "Estado de vale",
  estado_viatico: "Estado de viático",
};

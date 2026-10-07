import type { InventoryVoucherStatus } from "@/interfaces/inventory/inventory.interface";

export const formatInventoryCurrency = (value: number | null) =>
  value === null
    ? "Sin valor"
    :
  new Intl.NumberFormat("es-GT", {
    style: "currency",
    currency: "GTQ",
    minimumFractionDigits: 2,
  }).format(value);

export const formatInventoryDate = (value: string | null) => {
  if (!value) return "Sin traslados";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium" }).format(
    new Date(year, month - 1, day),
  );
};

export const voucherStatusLabel: Record<InventoryVoucherStatus, string> = {
  borrador: "Borrador",
  trasladado: "Trasladado",
  recibido_sgn: "Recibido SGN",
  entregado_inventarios: "Entregado Inventarios",
  cerrado: "Cerrado",
  anulado: "Anulado",
};

export const voucherStatusClass: Record<InventoryVoucherStatus, string> = {
  borrador: "bg-slate-100 text-slate-700",
  trasladado: "bg-amber-100 text-amber-800",
  recibido_sgn: "bg-sky-100 text-sky-800",
  entregado_inventarios: "bg-violet-100 text-violet-800",
  cerrado: "bg-emerald-100 text-emerald-800",
  anulado: "bg-rose-100 text-rose-800",
};

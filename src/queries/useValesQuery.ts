import { useQuery } from "@tanstack/react-query";
import { fetchVales } from "@/api/vales.api";
import { valeParse } from "@/helpers/valesParse";
import type { EstadoVale } from "@/interfaces/budgetInfo.interface";
import type { PurchaseVoucherSnapshot } from "@/interfaces/inventory/inventory.interface";

export const useValesQuery = (estados: EstadoVale[]) => {
  return useQuery({
    queryKey: ["vales"],
    queryFn: fetchVales,
    enabled: estados.length > 0,
    select: (data) => valeParse(data, estados),
    staleTime: 1000 * 60 * 5,
  });
};

export const usePurchaseVouchersQuery = () => useQuery({
  queryKey: ["purchase-vouchers"],
  queryFn: fetchVales,
  select: (rows): PurchaseVoucherSnapshot[] => {
    const vouchers = new Map<string, PurchaseVoucherSnapshot>();
    for (const row of rows) {
      const displayKey = `${row.no_solicitud}-${row.anio_solicitud}`;
      if (!vouchers.has(displayKey)) {
        vouchers.set(displayKey, {
          displayKey,
          year: row.anio_solicitud,
          number: row.no_solicitud,
          action: row.Accion,
          applicant: row.Solicitante,
        });
      }
    }
    return [...vouchers.values()];
  },
  staleTime: 1000 * 60 * 5,
});

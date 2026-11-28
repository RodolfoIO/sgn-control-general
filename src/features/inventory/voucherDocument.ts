import { isPalacioDeLosDeportesName } from "@/features/inventory/facilityScope";
import type { InventoryVoucher } from "@/interfaces/inventory/inventory.interface";

export const FIN_FOR_36_EFFECTIVE_DATE = "2026-10-30";
export const SUBGERENCIA_GESTION_NACIONAL =
  "Subgerencia de Gestión Nacional";

const guatemalaDateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "America/Guatemala",
  year: "numeric",
});

export const getGuatemalaToday = () => {
  const parts = guatemalaDateFormatter.formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
};

export const getVoucherDocumentDate = (
  voucher: Pick<InventoryVoucher, "transferDate">,
) => voucher.transferDate?.slice(0, 10) || getGuatemalaToday();

export const usesFinFor36Document = (
  voucher: Pick<InventoryVoucher, "transferDate">,
) => getVoucherDocumentDate(voucher) >= FIN_FOR_36_EFFECTIVE_DATE;

export const formatVoucherDocumentDate = (value: string) => {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
};

export const formatFinFor36Amount = (value: number | null) =>
  value === null
    ? ""
    : `Q ${new Intl.NumberFormat("es-GT", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value)}`;

export const formatFinFor36Organization = (
  facilityName: string,
  region: string | null,
) => {
  if (isPalacioDeLosDeportesName(facilityName)) {
    return SUBGERENCIA_GESTION_NACIONAL;
  }

  const trimmedRegion = region?.trim();
  return trimmedRegion ? `${facilityName}, ${trimmedRegion}` : facilityName;
};

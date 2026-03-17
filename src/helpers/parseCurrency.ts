export function parseCurrency(value: string): number {
  if (!value) return 0;
    return parseFloat(
      value
        .replace("Q.", "")
        .replace(/,/g, "")
        .trim()
    );
  }

export function formatCurrency(value: number): string {
  if (isNaN(value)) return "Q. 0.00";
    return value.toLocaleString("es-GT", { style: "currency", currency: "GTQ" });
  }
export function parseCurrency(value: string): number {
    return parseFloat(
      value
        .replace("Q.", "")
        .replace(/,/g, "")
        .trim()
    );
  }
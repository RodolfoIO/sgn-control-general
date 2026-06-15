export const handleDate = (
  date: string | Date | null | undefined
) => {
  if (!date) return "Sin información";

  const d = date instanceof Date
    ? date
    : new Date(date);

  if (isNaN(d.getTime()))
    return "Sin información";

  return d.toLocaleDateString("es-GT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

export const toInputDate = (date: Date | string | null | undefined) => {
  if (!date) return "";

  const d = date instanceof Date ? date : new Date(date);

  return isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
};

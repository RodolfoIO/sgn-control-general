export const handleDate = (
  date: string | Date | null | undefined
) => {
  if (!date) return "Sin información";

  let d: Date;

  if (date instanceof Date) {
    d = date;
  } else {
    const parts = date.split("-");

    if (parts.length === 3) {
      d = new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2])
      );
    } else {
      d = new Date(date);
    }
  }

  if (isNaN(d.getTime())) {
    return "Sin información";
  }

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

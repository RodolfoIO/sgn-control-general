export const handleDate = (
  date: string | Date | null | undefined
) => {
  if (!date) return "Sin información";

  let d: Date;

  if (date instanceof Date) {
    d = date;
  } else {
    const normalizedDate = date.trim().split("T")[0].split(" ")[0];
    const parts = normalizedDate.split(/[-/]/);

    if (parts.length === 3) {
      const isDayFirst = parts[0].length !== 4;
      d = new Date(
        Number(isDayFirst ? parts[2] : parts[0]),
        Number(parts[1]) - 1,
        Number(isDayFirst ? parts[0] : parts[2])
      );
    } else {
      d = new Date(normalizedDate);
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

// Formatea la fecha según el calendario local. `toISOString` convierte a UTC y
// en Guatemala (UTC-6) puede devolver el día siguiente por la tarde.
export const toLocalInputDate = (date: Date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export const getAge = (fechaNacimiento: string | Date) => {
  const nacimiento = new Date(fechaNacimiento);
  const hoy = new Date();

  let edad = hoy.getFullYear() - nacimiento.getFullYear();

  const mes = hoy.getMonth() - nacimiento.getMonth();

  if (
    mes < 0 ||
    (mes === 0 && hoy.getDate() < nacimiento.getDate())
  ) {
    edad--;
  }

  return edad;
};

export const dateDiff = (fechaNacimiento: string | Date) => {
  const nacimiento = new Date(fechaNacimiento);
  const hoy = new Date();

  let años = hoy.getFullYear() - nacimiento.getFullYear();
  let meses = hoy.getMonth() - nacimiento.getMonth();

  if (hoy.getDate() < nacimiento.getDate()) {
    meses--;
  }

  if (meses < 0) {
    años--;
    meses += 12;
  }

  if (años === 0) {
    return `${meses} ${meses === 1 ? "mes" : "meses"}`;
  }

  return `${años} ${años === 1 ? "año" : "años"}${
    meses > 0 ? ` y ${meses} ${meses === 1 ? "mes" : "meses"}` : ""
  }`;
};

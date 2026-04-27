// helpers/fechas.ts

export const calcularDiasHabiles = (
  inicio: Date,
  fin: Date = new Date()
) => {
  let dias = 0;
  const actual = new Date(inicio);

  while (actual <= fin) {
    const dia = actual.getDay();
    if (dia !== 0 && dia !== 6) dias++;
    actual.setDate(actual.getDate() + 1);
  }

  return dias;
};
// features/tickets/helpers/transformaciones.ts

export const recordAArray = (
  data: Record<string, number>
) => {
  return Object.entries(data).map(([nombre, cantidad]) => ({
    nombre,
    cantidad,
  }));
};
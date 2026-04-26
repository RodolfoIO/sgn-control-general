import { normalizarTexto } from "./normalizacion";

export const agruparPor = <T>(
    items: T[],
    obtenerClave: (item: T) => string,
    filtro?: (item: T) => boolean
  ) => {
    return items.reduce((acc, item) => {
      if (filtro && !filtro(item)) return acc;
  
      const clave = normalizarTexto(obtenerClave(item)) || "Sin dato";
  
      acc[clave] = (acc[clave] || 0) + 1;
  
      return acc;
    }, {} as Record<string, number>);
  };
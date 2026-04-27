
export const normalizarTexto = (valor?: string | null) =>
  (valor || "").trim();

export const normalizarClave = (valor?: string | null) =>
  normalizarTexto(valor).toLowerCase();
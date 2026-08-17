/**
 * Convierte un enlace de Google Drive en un enlace directo.
 *
 * @param {string} url Enlace o ID del archivo.
 * @return {string} Enlace directo.
 */
export function getDirectImageUrl(url: string): string {
  if (!url) return "";

  let fileId = "";

  // Si ya parece ser un ID
  if (/^[a-zA-Z0-9_-]{20,}$/.test(url)) {
    fileId = url;
  }
  // Formato: open?id=
  else if (url.includes("id=")) {
    fileId = url.match(/[?&]id=([^&]+)/)?.[1] || "";
  }
  // Formato: /file/d/
  else if (url.includes("/file/d/")) {
    fileId = url.match(/\/file\/d\/([^/]+)/)?.[1] || "";
  }
  // Formato: /d/
  else if (url.includes("/d/")) {
    fileId = url.match(/\/d\/([^/]+)/)?.[1] || "";
  }

  if (!fileId) {
    throw new Error("No se pudo obtener el ID del archivo.");
  }

  return `https://lh3.googleusercontent.com/d/${fileId}`;
}
import { expect, type Locator, type Page } from "@playwright/test";

export type Usuario = "admin" | "region" | "inventario" | "sinasistente";

export const CONTRASENA = "sgn-local-123";
export const CORREO: Record<Usuario, string> = {
  admin: "admin@sgn.test",
  region: "region@sgn.test",
  inventario: "inventario@sgn.test",
  sinasistente: "sinasistente@sgn.test",
};
export const ESTADO_SESION = (usuario: Usuario) => `e2e/.auth/${usuario}.json`;

export const abrirAsistente = async (page: Page) => {
  await page.goto("/#/home/asistente");
  await expect(page.getByRole("heading", { name: "Asistente de consultas" })).toBeVisible();
};

/** Escribe la pregunta y la envía con Enter, como lo haría una persona. */
export const preguntar = async (page: Page, texto: string) => {
  const campo = page.getByLabel("Pregunta", { exact: true });
  await campo.fill(texto);
  await campo.press("Enter");
};

/** Última respuesta del asistente con el estado esperado (espera a que aparezca). */
export const respuestaConEstado = async (page: Page, estado: string): Promise<Locator> => {
  const respuesta = page.locator(`[data-testid="asistente-respuesta"][data-estado="${estado}"]`).last();
  await expect(respuesta).toBeVisible({ timeout: 45_000 });
  return respuesta;
};

export const pausa = (page: Page, ms = 1000) => page.waitForTimeout(ms);

export const activarTemaOscuro = async (page: Page) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
};

/**
 * Razón de contraste WCAG entre el color de texto y el fondo opaco de un elemento.
 * Se normalizan los colores (oklch, etc.) pintándolos en un canvas.
 */
export const contrasteDe = async (elemento: Locator): Promise<number> =>
  elemento.evaluate((nodo) => {
    const contexto = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const pintar = (color: string) => {
      contexto.clearRect(0, 0, 1, 1);
      contexto.fillStyle = "#000";
      contexto.fillStyle = color;
      contexto.fillRect(0, 0, 1, 1);
      return contexto.getImageData(0, 0, 1, 1).data;
    };
    const luminancia = (datos: Uint8ClampedArray) => {
      const [r, g, b] = [datos[0], datos[1], datos[2]].map((valor) => {
        const c = valor / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    const texto = luminancia(pintar(getComputedStyle(nodo).color));
    let fondo = "rgb(255, 255, 255)";
    for (let actual: Element | null = nodo; actual; actual = actual.parentElement) {
      const color = getComputedStyle(actual).backgroundColor;
      contexto.clearRect(0, 0, 1, 1);
      contexto.fillStyle = color;
      contexto.fillRect(0, 0, 1, 1);
      if (contexto.getImageData(0, 0, 1, 1).data[3] === 255) {
        fondo = color;
        break;
      }
    }
    const fondoLuminancia = luminancia(pintar(fondo));
    const [claro, oscuro] = texto > fondoLuminancia ? [texto, fondoLuminancia] : [fondoLuminancia, texto];
    return (claro + 0.05) / (oscuro + 0.05);
  });

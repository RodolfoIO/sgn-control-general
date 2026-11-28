import { expect, test } from "@playwright/test";

import { abrirAsistente, ESTADO_SESION, type Usuario } from "./helpers";

const grupoAsistente = (page: import("@playwright/test").Page) =>
  page.locator('[data-slot="sidebar-group-label"]').getByText("Asistente", { exact: true });

test.describe("admin", () => {
  test.use({ storageState: ESTADO_SESION("admin") });

  test("ve el asistente en el menú y puede abrir la ruta", async ({ page }) => {
    await page.goto("/#/home");
    await grupoAsistente(page).click();
    const enlace = page.getByRole("link", { name: "Asistente de consultas" });
    await expect(enlace).toBeVisible();
    await enlace.click();
    await expect(page).toHaveURL(/#\/home\/asistente$/);
    await expect(page.getByRole("heading", { name: "Asistente de consultas" })).toBeVisible();
  });
});

test.describe("sinasistente", () => {
  test.use({ storageState: ESTADO_SESION("sinasistente") });

  test("no ve la entrada del menú", async ({ page }) => {
    await page.goto("/#/home");
    // Ancla: el menú ya cargó (hay otros grupos) antes de comprobar la ausencia.
    await expect(page.locator('[data-slot="sidebar-group-label"]').first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(grupoAsistente(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Asistente de consultas" })).toHaveCount(0);
  });

  test("la URL directa muestra acceso denegado y no el chat", async ({ page }) => {
    await page.goto("/#/home/asistente");
    await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
    await expect(page.getByLabel("Pregunta", { exact: true })).toHaveCount(0);
  });
});

// Cada usuario con el permiso `asistente` abre la página y obtiene una respuesta.
for (const usuario of ["region", "inventario"] satisfies Usuario[]) {
  test.describe(usuario, () => {
    test.use({ storageState: ESTADO_SESION(usuario) });

    test("abre el asistente", async ({ page }) => {
      await abrirAsistente(page);
      await expect(page.getByLabel("Pregunta", { exact: true })).toBeEnabled();
    });
  });
}

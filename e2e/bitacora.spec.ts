import { expect, test } from "@playwright/test";

import { abrirAsistente, ESTADO_SESION, preguntar, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

const ENLACE = "Bitácora del asistente";

test.describe("bitácora para administración", () => {
  test.use({ storageState: ESTADO_SESION("admin") });

  test("una consulta recién hecha aparece con su respuesta, SQL y pasos", async ({ page }) => {
    await abrirAsistente(page);
    await preguntar(page, PREGUNTAS.ok.texto);
    await respuestaConEstado(page, "OK");

    await page.locator('[data-sidebar="group-label"]').getByText("Asistente", { exact: true }).click();
    await page.getByRole("link", { name: ENLACE }).click();
    await expect(page.getByRole("heading", { name: ENLACE })).toBeVisible();

    const fila = page.getByTestId("bitacora-fila").first();
    await expect(fila).toContainText(PREGUNTAS.ok.texto);
    await expect(fila).toContainText("Respondida");

    await fila.getByRole("button", { name: /Ver detalle/ }).click();
    const detalle = page.getByTestId("bitacora-detalle");
    await expect(detalle.getByTestId("bitacora-respuesta")).not.toContainText("no guardó");
    await expect(detalle).toContainText("agentes.inventario_bienes");
    await expect(detalle.getByTestId("bitacora-paso").first()).toContainText("Filtro de alcance");
  });

  test("filtra por resultado y por texto", async ({ page }) => {
    await abrirAsistente(page);
    await preguntar(page, PREGUNTAS.fueraDeAlcance.texto);
    await respuestaConEstado(page, "FUERA_DE_ALCANCE");

    await page.goto("/#/home/bitacora-asistente");
    await page.getByLabel("Resultado", { exact: true }).selectOption("RECHAZADO");
    await page.getByLabel("Buscar", { exact: true }).fill(PREGUNTAS.fueraDeAlcance.texto);
    // La tabla conserva las filas anteriores mientras carga: hay que esperar la respuesta filtrada.
    const filtrada = page.waitForResponse(
      (r) => r.url().includes("agentes_bitacora_consultas") && r.request().postData()?.includes("RECHAZADO") === true,
    );
    await page.getByRole("button", { name: "Filtrar" }).click();
    const { resumen } = await (await filtrada).json();
    await expect(page.getByTestId("bitacora-total")).toContainText(String(resumen.total));

    const filas = page.getByTestId("bitacora-fila");
    await expect(filas.first()).toContainText("Fuera de alcance");
    for (const fila of await filas.all()) await expect(fila).toContainText(PREGUNTAS.fueraDeAlcance.texto);

    await page.getByLabel("Buscar", { exact: true }).fill("texto que nadie preguntó");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page.getByTestId("bitacora-vacia")).toBeVisible();
  });
});

for (const usuario of ["region", "inventario", "sinasistente"] as const) {
  test.describe(`bitácora vedada a ${usuario}`, () => {
    test.use({ storageState: ESTADO_SESION(usuario) });

    test("no tiene enlace y la URL directa no muestra datos", async ({ page }) => {
      await page.goto("/#/home");
      await expect(page.locator('[data-sidebar="group-label"]').first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      for (const grupo of await page.locator('[data-sidebar="group-label"]').all()) await grupo.click();
      await expect(page.getByRole("link", { name: ENLACE })).toHaveCount(0);

      await page.goto("/#/home/bitacora-asistente");
      await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
      await expect(page.getByTestId("bitacora-fila")).toHaveCount(0);
    });
  });
}

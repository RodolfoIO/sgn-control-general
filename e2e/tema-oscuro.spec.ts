import { expect, test } from "@playwright/test";

import { abrirAsistente, activarTemaOscuro, contrasteDe, ESTADO_SESION, preguntar, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

test.use({ storageState: ESTADO_SESION("admin") });

const CONTRASTE_MINIMO_AA = 4.5;

for (const tema of ["claro", "oscuro"] as const) {
  test(`tema ${tema}: la respuesta y sus avisos tienen contraste legible`, async ({ page }, testInfo) => {
    await abrirAsistente(page);
    if (tema === "oscuro") {
      await activarTemaOscuro(page);
      await expect(page.locator("html")).toHaveClass(/dark/);
    }

    await preguntar(page, PREGUNTAS.ok.texto);
    const respuesta = await respuestaConEstado(page, "OK");
    await respuesta.getByText(/Consultas ejecutadas/).click();

    await expect.poll(() => contrasteDe(respuesta.locator("p").first())).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);
    await expect.poll(() => contrasteDe(respuesta.getByTestId("asistente-estado"))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);
    await expect.poll(() => contrasteDe(respuesta.getByTestId("asistente-sql").first())).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);
    await expect.poll(() => contrasteDe(page.getByTestId("asistente-pregunta"))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);

    // Estados con colores propios: escalado y fuera de alcance.
    await preguntar(page, PREGUNTAS.escalar.texto);
    const escalada = await respuestaConEstado(page, "ESCALAR");
    await expect.poll(() => contrasteDe(escalada.getByTestId("asistente-escalado"))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);
    await expect.poll(() => contrasteDe(escalada.getByTestId("asistente-estado"))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_AA);

    await testInfo.attach(`asistente-${tema}`, { body: await page.screenshot(), contentType: "image/png" });
  });
}

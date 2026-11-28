import { expect, test } from "@playwright/test";

import { abrirAsistente, ESTADO_SESION, preguntar, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

test.use({ storageState: ESTADO_SESION("admin") });

for (const [etiqueta, boton, util] of [
  ["útil", "Útil", true],
  ["no útil", "No útil", false],
] as const) {
  test(`la valoración ${etiqueta} se guarda con la RPC agentes_valorar`, async ({ page }) => {
    await abrirAsistente(page);
    await preguntar(page, PREGUNTAS.ok.texto);
    const respuesta = await respuestaConEstado(page, "OK");

    await respuesta.getByRole("button", { name: boton, exact: true }).click();
    await respuesta.getByLabel("Comentario (opcional)").fill(`Comentario de prueba E2E (${etiqueta})`);

    const llamada = page.waitForResponse((r) => r.url().includes("/rpc/agentes_valorar") && r.request().method() === "POST");
    await respuesta.getByRole("button", { name: "Enviar valoración" }).click();
    const resultado = await llamada;

    expect(resultado.ok()).toBe(true);
    expect(resultado.request().postDataJSON()).toMatchObject({
      p_util: util,
      p_comentario: `Comentario de prueba E2E (${etiqueta})`,
    });
    await expect(respuesta.getByTestId("valoracion-gracias")).toBeVisible();
  });
}

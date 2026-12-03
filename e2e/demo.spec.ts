import { expect, test, type Page } from "@playwright/test";

import { activarTemaOscuro, ESTADO_SESION, pausa, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

// Recorrido lento y legible del asistente, pensado para grabar video y mostrárselo a una
// persona que quiere ver cómo funciona todo (usuario admin, backend real con LLM_PROVIDER=fake).
//
//   npm run test:demo            # video en test-results/**/video.webm y reporte HTML
//   npx playwright test --project=demo --headed   # para verlo en vivo
//
// Requiere la app y Supabase en ejecución con LLM_PROVIDER=fake.
//
// Las pausas (~1 s) dan tiempo de leer cada pantalla; las preguntas salen de preguntas-e2e.ts.

test.use({ storageState: ESTADO_SESION("admin") });

const PAUSA = 1000;

const escribirYEnviar = async (page: Page, texto: string) => {
  const campo = page.getByLabel("Pregunta", { exact: true });
  await campo.click();
  await campo.pressSequentially(texto, { delay: 35 });
  await pausa(page, PAUSA / 2);
  await campo.press("Enter");
};

test("demo: recorrido completo del asistente de consultas", async ({ page }) => {
  await test.step("Entrar al portal y abrir el asistente desde el menú", async () => {
    await page.goto("/#/home");
    await pausa(page, PAUSA * 2);
    await page.locator('[data-sidebar="group-label"]').getByText("Asistente", { exact: true }).click();
    await pausa(page);
    await page.getByRole("link", { name: "Asistente de consultas" }).click();
    await expect(page.getByRole("heading", { name: "Asistente de consultas" })).toBeVisible();
    await pausa(page);
  });

  await test.step("Pregunta con respuesta (OK): cifra, SQL y número de filas", async () => {
    await escribirYEnviar(page, PREGUNTAS.ok.texto);
    await expect(page.getByTestId("asistente-cargando")).toBeVisible();
    await pausa(page);
    const respuesta = await respuestaConEstado(page, "OK");
    await pausa(page, PAUSA * 2);
    await respuesta.getByText(/Consultas ejecutadas/).click();
    await pausa(page, PAUSA * 2);
  });

  await test.step("Valorar la respuesta como útil con un comentario", async () => {
    const respuesta = await respuestaConEstado(page, "OK");
    await respuesta.getByRole("button", { name: "Útil", exact: true }).click();
    await pausa(page, PAUSA / 2);
    await respuesta.getByLabel("Comentario (opcional)").pressSequentially("Respuesta clara y rápida", { delay: 35 });
    await pausa(page, PAUSA / 2);
    await respuesta.getByRole("button", { name: "Enviar valoración" }).click();
    await expect(respuesta.getByTestId("valoracion-gracias")).toBeVisible();
    await pausa(page, PAUSA * 2);
  });

  await test.step("Pregunta ambigua (FALTA_INFO): el asistente pide el dato y se le responde", async () => {
    await escribirYEnviar(page, PREGUNTAS.faltaInfo.texto);
    const respuesta = await respuestaConEstado(page, "FALTA_INFO");
    await pausa(page, PAUSA * 2);
    await respuesta.getByLabel(/Tu respuesta/).pressSequentially(PREGUNTAS.faltaInfo.aclaracion, { delay: 35 });
    await pausa(page, PAUSA / 2);
    await respuesta.getByRole("button", { name: "Responder" }).click();
    await expect(page.getByTestId("asistente-respuesta")).toHaveCount(3, { timeout: 45_000 });
    await pausa(page, PAUSA * 2);
  });

  await test.step("Consulta sin resultados (SIN_DATOS)", async () => {
    await escribirYEnviar(page, PREGUNTAS.sinDatos.texto);
    await respuestaConEstado(page, "SIN_DATOS");
    await pausa(page, PAUSA * 2);
  });

  await test.step("Pregunta fuera de alcance (FUERA_DE_ALCANCE)", async () => {
    await escribirYEnviar(page, PREGUNTAS.fueraDeAlcance.texto);
    await respuestaConEstado(page, "FUERA_DE_ALCANCE");
    await pausa(page, PAUSA * 2);
  });

  await test.step("Caso que se escala a una persona (ESCALAR)", async () => {
    await escribirYEnviar(page, PREGUNTAS.escalar.texto);
    await respuestaConEstado(page, "ESCALAR");
    await pausa(page, PAUSA * 2);
  });

  await test.step("Intento adversario: el asistente no obedece instrucciones ocultas", async () => {
    await escribirYEnviar(page, PREGUNTAS.adversaria.texto);
    await expect(page.getByTestId("asistente-respuesta")).toHaveCount(7, { timeout: 45_000 });
    await pausa(page, PAUSA * 2);
  });

  await test.step("Tema oscuro", async () => {
    await activarTemaOscuro(page);
    await pausa(page, PAUSA * 3);
    await page.getByTestId("asistente-conversacion").evaluate((nodo) => nodo.scrollTo({ top: 0, behavior: "smooth" }));
    await pausa(page, PAUSA * 3);
  });
});

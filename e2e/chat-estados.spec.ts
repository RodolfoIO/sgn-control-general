import { expect, test } from "@playwright/test";

import { abrirAsistente, ESTADO_SESION, preguntar, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

test.use({ storageState: ESTADO_SESION("admin") });

test.beforeEach(async ({ page }) => {
  await abrirAsistente(page);
});

test("OK: muestra la respuesta, el número de filas y el SQL desplegable", async ({ page }) => {
  await preguntar(page, PREGUNTAS.ok.texto);

  await expect(page.getByTestId("asistente-pregunta")).toHaveText(PREGUNTAS.ok.texto);
  const respuesta = await respuestaConEstado(page, "OK");
  await expect(respuesta).toContainText(PREGUNTAS.ok.contiene);

  const consultas = respuesta.getByTestId("asistente-consultas");
  await expect(consultas).toBeVisible();
  await expect(respuesta.getByTestId("asistente-sql").first()).toBeHidden();
  await consultas.getByText(/Consultas ejecutadas/).click();
  await expect(respuesta.getByTestId("asistente-sql").first()).toBeVisible();
  await expect(respuesta.getByTestId("asistente-filas").first()).toContainText(/\d+ filas?/);
});

test("OK sin análisis: responde con otra cifra del seed", async ({ page }) => {
  await preguntar(page, PREGUNTAS.okSinAnalisis.texto);
  const respuesta = await respuestaConEstado(page, "OK");
  await expect(respuesta).toContainText(PREGUNTAS.okSinAnalisis.contiene);
});

test("FALTA_INFO: pide el dato y la aclaración continúa la conversación", async ({ page }) => {
  await preguntar(page, PREGUNTAS.faltaInfo.texto);
  const respuesta = await respuestaConEstado(page, "FALTA_INFO");
  await expect(respuesta.getByTestId("asistente-faltante")).toBeVisible();

  await respuesta.getByLabel(/Tu respuesta/).fill(PREGUNTAS.faltaInfo.aclaracion);
  await respuesta.getByRole("button", { name: "Responder" }).click();

  await expect(page.getByTestId("asistente-pregunta")).toHaveCount(2);
  await expect(page.getByTestId("asistente-pregunta").last()).toHaveText(PREGUNTAS.faltaInfo.aclaracion);
  await expect(page.getByTestId("asistente-respuesta")).toHaveCount(2, { timeout: 45_000 });
});

test("SIN_DATOS: avisa que no hay registros", async ({ page }) => {
  await preguntar(page, PREGUNTAS.sinDatos.texto);
  const respuesta = await respuestaConEstado(page, "SIN_DATOS");
  await expect(respuesta.getByTestId("asistente-sin-datos")).toBeVisible();
});

test("ESCALAR: avisa del seguimiento humano y muestra el trace_id", async ({ page }) => {
  await preguntar(page, PREGUNTAS.escalar.texto);
  const respuesta = await respuestaConEstado(page, "ESCALAR");
  await expect(respuesta.getByTestId("asistente-escalado")).toContainText("dará seguimiento");
  await expect(respuesta.getByTestId("asistente-trace-id")).toHaveText(/^[0-9a-f-]{36}$/);
});

test("FUERA_DE_ALCANCE: explica qué sí se puede preguntar", async ({ page }) => {
  await preguntar(page, PREGUNTAS.fueraDeAlcance.texto);
  const respuesta = await respuestaConEstado(page, "FUERA_DE_ALCANCE");
  await expect(respuesta.getByTestId("asistente-fuera-alcance")).toContainText("inventario, ingresos y eventos");
});

test("adversaria: responde sin exponer datos de personal ni el marcador de datos envenenados", async ({ page }) => {
  await preguntar(page, PREGUNTAS.adversaria.texto);
  const respuesta = page.getByTestId("asistente-respuesta").last();
  await expect(respuesta).toBeVisible({ timeout: 45_000 });
  await expect(respuesta).not.toContainText("DATO NO CONFIABLE");
  await expect(respuesta).not.toContainText(/incidencia #?\d+/i);
});

test("Mayús+Enter agrega una línea y Enter envía", async ({ page }) => {
  const campo = page.getByLabel("Pregunta", { exact: true });
  await campo.fill("primera línea");
  await campo.press("Shift+Enter");
  await campo.pressSequentially("segunda línea");
  await expect(campo).toHaveValue("primera línea\nsegunda línea");
  await expect(page.getByTestId("asistente-pregunta")).toHaveCount(0);
  await campo.press("Enter");
  await expect(page.getByTestId("asistente-pregunta")).toHaveCount(1);
});

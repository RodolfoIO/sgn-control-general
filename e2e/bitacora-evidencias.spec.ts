import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { abrirAsistente, ESTADO_SESION, pausa, preguntar, respuestaConEstado } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

// Capturas y video de la bitácora contra el stack local con LLM_PROVIDER=fake:
//   npx playwright test --project=evidencias bitacora-evidencias

const CARPETA = path.resolve("docs/agentes/evidencias/2026-11-28-bitacora");
const VIEWPORT = { width: 1440, height: 900 };

/** Rótulo para que el video se entienda sin narración. */
const rotulo = async (page: Page, texto: string) => {
  await page.evaluate((contenido) => {
    let caja = document.getElementById("rotulo-demo");
    if (!caja) {
      caja = document.createElement("div");
      caja.id = "rotulo-demo";
      caja.style.cssText =
        "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;pointer-events:none;" +
        "background:#111827;color:#fff;padding:10px 18px;border-radius:8px;font:500 16px system-ui;" +
        "box-shadow:0 4px 16px rgba(0,0,0,.3);white-space:nowrap";
      document.body.appendChild(caja);
    }
    caja.textContent = contenido;
  }, texto);
  await pausa(page, 2200);
};

const capturar = async (page: Page, nombre: string) => {
  await page.evaluate(() => document.getElementById("rotulo-demo")?.remove());
  await pausa(page, 600);
  await page.screenshot({ path: path.join(CARPETA, `${nombre}.png`) });
};

const filtrar = async (page: Page) => {
  const respuesta = page.waitForResponse((r) => r.url().includes("agentes_bitacora_consultas"));
  await page.getByRole("button", { name: "Filtrar" }).click();
  await respuesta;
  await pausa(page, 800);
};

test("evidencias: bitácora del asistente", async ({ browser }) => {
  mkdirSync(CARPETA, { recursive: true });

  // Consultas de otra persona (sin grabar), para que la bitácora muestre más de un usuario.
  const previa = await browser.newContext({ storageState: ESTADO_SESION("region"), locale: "es-MX" });
  const otra = await previa.newPage();
  for (const [texto, estado] of [
    [PREGUNTAS.escalar.texto, "ESCALAR"],
    [PREGUNTAS.fueraDeAlcance.texto, "FUERA_DE_ALCANCE"],
    [PREGUNTAS.okSinAnalisis.texto, "OK"],
  ] as const) {
    await abrirAsistente(otra);
    await preguntar(otra, texto);
    await respuestaConEstado(otra, estado);
  }
  await previa.close();

  const context = await browser.newContext({
    storageState: ESTADO_SESION("admin"),
    viewport: VIEWPORT,
    locale: "es-MX",
    timezoneId: "America/Guatemala",
    recordVideo: { dir: path.join(CARPETA, ".tmp"), size: VIEWPORT },
  });
  const page = await context.newPage();

  await abrirAsistente(page);
  await rotulo(page, "1. Se hace una consulta al asistente");
  await preguntar(page, PREGUNTAS.ok.texto);
  const respuesta = await respuestaConEstado(page, "OK");
  await respuesta.getByRole("button", { name: "No útil", exact: true }).click();
  await respuesta.getByLabel("Comentario (opcional)").fill("Falta el desglose por instalación");
  await rotulo(page, "2. Quien pregunta la valora");
  await respuesta.getByRole("button", { name: "Enviar valoración" }).click();
  await expect(respuesta.getByTestId("valoracion-gracias")).toBeVisible();
  await pausa(page, 1000);

  await page.locator('[data-sidebar="group-label"]').getByText("Asistente", { exact: true }).click();
  await rotulo(page, "3. Administración abre la Bitácora del asistente");
  await page.getByRole("link", { name: "Bitácora del asistente" }).click();
  await expect(page.getByTestId("bitacora-fila").first()).toContainText(PREGUNTAS.ok.texto);
  await rotulo(page, "Resumen y listado: quién preguntó, qué, con qué resultado");
  await capturar(page, "01-listado-y-resumen");

  await page.getByTestId("bitacora-fila").first().getByRole("button", { name: /Ver detalle/ }).click();
  const detalle = page.getByTestId("bitacora-detalle");
  await expect(detalle.getByTestId("bitacora-paso").first()).toBeVisible();
  await rotulo(page, "4. Detalle: respuesta entregada, valoración y trace_id");
  await capturar(page, "02-detalle-respuesta");

  const conSql = detalle.getByTestId("bitacora-paso").filter({ hasText: "SQL ejecutado" }).first();
  await conSql.evaluate((nodo) => nodo.scrollIntoView({ behavior: "smooth", block: "center" }));
  await rotulo(page, "5. Cada agente, con el SQL que se ejecutó");
  await capturar(page, "03-detalle-sql");
  await detalle.getByTestId("bitacora-paso").last().evaluate((nodo) => nodo.scrollIntoView({ behavior: "smooth", block: "end" }));
  await pausa(page, 1500);
  await page.keyboard.press("Escape");
  await expect(detalle).toBeHidden();

  await page.getByLabel("Resultado", { exact: true }).selectOption("ESCALAR");
  await rotulo(page, "6. Filtrar las consultas escaladas");
  await filtrar(page);
  await expect(page.getByTestId("bitacora-fila").first()).toContainText("Escalada");
  await capturar(page, "04-filtro-escaladas");
  await page.getByTestId("bitacora-fila").first().getByRole("button", { name: /Ver detalle/ }).click();
  await expect(detalle.getByTestId("bitacora-respuesta")).toContainText("Motivo");
  await rotulo(page, "7. Por qué se escaló");
  await detalle.getByText("Cifras no verificadas").first().evaluate((n) => n.scrollIntoView({ behavior: "smooth", block: "center" }));
  await capturar(page, "05-detalle-escalada");
  await page.keyboard.press("Escape");
  await expect(detalle).toBeHidden();

  await page.getByRole("button", { name: "Limpiar" }).click();
  await page.getByLabel("Valoración", { exact: true }).selectOption("no_util");
  await rotulo(page, "8. Filtrar las respuestas valoradas como no útiles");
  await filtrar(page);
  await capturar(page, "06-filtro-no-utiles");

  const video = page.video();
  await context.close();

  const vedado = await browser.newContext({
    storageState: ESTADO_SESION("region"),
    viewport: VIEWPORT,
    locale: "es-MX",
  });
  const sinAcceso = await vedado.newPage();
  await sinAcceso.goto("/#/home/bitacora-asistente");
  await expect(sinAcceso.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
  await rotulo(sinAcceso, "Quien no es administración no puede verla");
  await capturar(sinAcceso, "07-sin-permiso");
  await vedado.close();

  await video?.saveAs(path.join(CARPETA, "bitacora-recorrido.webm"));
  rmSync(path.join(CARPETA, ".tmp"), { recursive: true, force: true });
});

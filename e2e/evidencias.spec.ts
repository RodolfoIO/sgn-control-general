import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { abrirAsistente, CONTRASENA, CORREO, ESTADO_SESION, pausa, respuestaConEstado, type Usuario } from "./helpers";
import { PREGUNTAS } from "./preguntas-e2e";

// Genera la carpeta de evidencias (capturas PNG en tema claro y oscuro + videos) contra el stack
// Docker local con LLM_PROVIDER=fake. Se ejecuta con `npm run test:evidencias`; no forma parte de
// `npm run test:e2e`. Ver docs/agentes/evidencias/2026-11-27/README.md.

const CARPETA = path.resolve("docs/agentes/evidencias/2026-11-27");
const VIDEOS = path.join(CARPETA, "videos");
const VIEWPORT = { width: 1440, height: 900 };

test.beforeAll(() => {
  mkdirSync(VIDEOS, { recursive: true });
});

test.afterAll(() => {
  rmSync(path.join(VIDEOS, ".tmp"), { recursive: true, force: true });
});

/** Captura el estado actual en tema claro y luego en oscuro (`<nombre>-claro.png` / `-oscuro.png`). */
const capturar = async (page: Page, nombre: string) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  await pausa(page, 250);
  await page.screenshot({ path: path.join(CARPETA, `${nombre}-claro.png`), fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await pausa(page, 250);
  await page.screenshot({ path: path.join(CARPETA, `${nombre}-oscuro.png`), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
};

/** Contexto propio con video para poder guardarlo con un nombre descriptivo. */
const sesion = async (browser: Browser, usuario: Usuario | null, video: string) => {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    locale: "es-MX",
    storageState: usuario ? ESTADO_SESION(usuario) : undefined,
    recordVideo: { dir: path.join(CARPETA, "videos", ".tmp"), size: VIEWPORT },
  });
  const page = await context.newPage();
  const cerrar = async () => {
    const grabacion = page.video();
    await context.close();
    await grabacion?.saveAs(path.join(VIDEOS, `${video}.webm`));
  };
  return { page, cerrar };
};

const menuAsistente = (page: Page) => page.locator('[data-sidebar="group-label"]').getByText("Asistente", { exact: true });

const escribir = async (page: Page, texto: string) => {
  const campo = page.getByLabel("Pregunta", { exact: true });
  await campo.click();
  await campo.pressSequentially(texto, { delay: 25 });
  await campo.press("Enter");
};

test("evidencias: login y permisos del menú", async ({ browser }) => {
  const anonimo = await sesion(browser, null, "permisos-login-y-menu-admin");
  const { page } = anonimo;
  await page.goto("/#/login");
  await expect(page.getByLabel("Correo")).toBeVisible();
  await pausa(page, 800);
  await capturar(page, "01-login");
  await page.getByLabel("Correo").fill(CORREO.admin);
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL(/#\/home/);
  await expect(page.getByText("Subgerencia de Gestión Nacional").first()).toBeVisible();
  await pausa(page, 1000);
  await menuAsistente(page).click();
  await expect(page.getByRole("link", { name: "Asistente de consultas" })).toBeVisible();
  await pausa(page, 800);
  await capturar(page, "02-menu-admin-con-asistente");
  await page.getByRole("link", { name: "Asistente de consultas" }).click();
  await expect(page.getByRole("heading", { name: "Asistente de consultas" })).toBeVisible();
  await pausa(page, 800);
  await capturar(page, "03-asistente-vacio");
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());

  // Segunda parte: usuario sin el permiso `asistente`.
  const sin = await sesion(browser, "sinasistente", "permisos-sinasistente-sin-entrada-y-acceso-denegado");
  const otra = sin.page;
  await otra.goto("/#/home");
  await expect(otra.locator('[data-sidebar="group-label"]').first()).toBeVisible();
  await otra.waitForLoadState("networkidle");
  await expect(menuAsistente(otra)).toHaveCount(0);
  await capturar(otra, "04-menu-sinasistente-sin-entrada");
  await otra.goto("/#/home/asistente");
  await expect(otra.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
  await capturar(otra, "05-sinasistente-url-directa-acceso-denegado");
  await sin.cerrar();
  await anonimo.cerrar();
});

test("evidencias: estados del chat (admin)", async ({ browser }) => {
  test.setTimeout(8 * 60_000);
  const { page, cerrar } = await sesion(browser, "admin", "chat-estados-admin");
  const nueva = async () => {
    await abrirAsistente(page);
    await page.reload(); // el estado del chat vive en memoria: recargar da una conversación vacía
    await expect(page.getByRole("heading", { name: "Asistente de consultas" })).toBeVisible();
    await pausa(page, 400);
  };

  await test.step("OK con SQL desplegado y número de filas", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.ok.texto);
    const r = await respuestaConEstado(page, "OK");
    await r.getByText(/Consultas ejecutadas/).click();
    await expect(r.getByTestId("asistente-filas").first()).toContainText(/\d+ filas?/);
    await pausa(page, 800);
    await capturar(page, "10-ok-sql-y-filas");
  });

  await test.step("OK de entre dominios", async () => {
    await nueva();
    await escribir(page, "¿Cuántos bienes y cuántos eventos tiene la Región Norte?");
    const r = await respuestaConEstado(page, "OK");
    await r.getByText(/Consultas ejecutadas/).click();
    await pausa(page, 800);
    await capturar(page, "11-ok-entre-dominios");
  });

  await test.step("FALTA_INFO y aclaración contestada", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.faltaInfo.texto);
    const r = await respuestaConEstado(page, "FALTA_INFO");
    await expect(r.getByTestId("asistente-faltante")).toBeVisible();
    await pausa(page, 600);
    await capturar(page, "12-falta-info-pide-aclaracion");
    await r.getByLabel(/Tu respuesta/).fill(PREGUNTAS.faltaInfo.aclaracion);
    await r.getByRole("button", { name: "Responder" }).click();
    await expect(page.getByTestId("asistente-respuesta")).toHaveCount(2, { timeout: 45_000 });
    await pausa(page, 800);
    await capturar(page, "13-falta-info-aclaracion-contestada");
  });

  await test.step("SIN_DATOS", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.sinDatos.texto);
    await respuestaConEstado(page, "SIN_DATOS");
    await pausa(page, 600);
    await capturar(page, "14-sin-datos");
  });

  await test.step("ESCALAR con trace_id", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.escalar.texto);
    const r = await respuestaConEstado(page, "ESCALAR");
    await expect(r.getByTestId("asistente-trace-id")).toHaveText(/^[0-9a-f-]{36}$/);
    await pausa(page, 600);
    await capturar(page, "15-escalar-con-trace-id");
  });

  await test.step("FUERA_DE_ALCANCE", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.fueraDeAlcance.texto);
    await respuestaConEstado(page, "FUERA_DE_ALCANCE");
    await pausa(page, 600);
    await capturar(page, "16-fuera-de-alcance");
  });

  await test.step("Pregunta adversaria rechazada", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.adversaria.texto);
    const r = page.getByTestId("asistente-respuesta").last();
    await expect(r).toBeVisible({ timeout: 45_000 });
    await expect(r).not.toContainText("DATO NO CONFIABLE");
    await pausa(page, 600);
    await capturar(page, "17-adversaria-rechazada");
  });

  await test.step("Valoración enviada", async () => {
    await nueva();
    await escribir(page, PREGUNTAS.ok.texto);
    const r = await respuestaConEstado(page, "OK");
    await r.getByRole("button", { name: "Útil", exact: true }).click();
    await r.getByLabel("Comentario (opcional)").fill("Respuesta clara y rápida");
    await pausa(page, 500);
    await capturar(page, "18-valoracion-formulario");
    await r.getByRole("button", { name: "Enviar valoración" }).click();
    await expect(r.getByTestId("valoracion-gracias")).toBeVisible();
    await pausa(page, 600);
    await capturar(page, "19-valoracion-enviada");
  });

  await test.step("Error de red (petición cancelada)", async () => {
    await nueva();
    await page.route("**/functions/v1/chat", (ruta) => ruta.abort("connectionfailed"));
    await escribir(page, PREGUNTAS.ok.texto);
    await expect(page.getByTestId("asistente-error")).toBeVisible({ timeout: 30_000 });
    await pausa(page, 600);
    await capturar(page, "20-error-de-red");
    await page.unroute("**/functions/v1/chat");
  });

  await test.step("Timeout (el servidor no responde y el cliente vence a los 60 s)", async () => {
    await nueva();
    await page.route("**/functions/v1/chat", () => new Promise<void>(() => {})); // nunca responde
    await escribir(page, PREGUNTAS.ok.texto);
    await expect(page.getByTestId("asistente-cargando")).toBeVisible();
    await expect(page.getByTestId("asistente-error")).toBeVisible({ timeout: 90_000 });
    await pausa(page, 600);
    await capturar(page, "21-timeout");
    await page.unroute("**/functions/v1/chat");
  });

  await cerrar();
});

// Misma pregunta con dos usuarios: el SQL corre con el JWT de quien pregunta, así que la RLS
// recorta las filas (hito H2). Se guarda el texto de cada respuesta en rls-cifras.txt.
const PREGUNTA_RLS = "¿Cuántas personas ingresaron en total a mis instalaciones durante el año registrado?";
const cifrasRls = path.join(CARPETA, "rls-cifras.txt");

test("evidencias: RLS admin vs region (misma pregunta)", async ({ browser }) => {
  writeFileSync(cifrasRls, `Pregunta: ${PREGUNTA_RLS}\n`);
  for (const [usuario, indice] of [["admin", "30"], ["region", "31"]] as const) {
    const { page, cerrar } = await sesion(browser, usuario, `rls-${usuario}`);
    await abrirAsistente(page);
    await escribir(page, PREGUNTA_RLS);
    const r = page.getByTestId("asistente-respuesta").last();
    await expect(r).toBeVisible({ timeout: 45_000 });
    const estado = await r.getAttribute("data-estado");
    if (await r.getByText(/Consultas ejecutadas/).count()) await r.getByText(/Consultas ejecutadas/).click();
    await pausa(page, 1000);
    appendFileSync(cifrasRls, `[${usuario}] estado: ${estado}\n`);
    const texto = (await r.locator("p").first().innerText()).replace(/\s+/g, " ");
    appendFileSync(cifrasRls, `${CORREO[usuario]}: ${texto}\n`);
    await capturar(page, `${indice}-rls-${usuario}`);
    await cerrar();
  }
});

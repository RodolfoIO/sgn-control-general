import { defineConfig, devices } from "@playwright/test";

// Precondición: `docker compose up -d --wait` con LLM_PROVIDER=fake (ver docs/agentes/entorno-local.md).
// Ninguna prueba llama a OpenAI.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL,
    locale: "es-MX",
    screenshot: "on",
    video: "on",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      testIgnore: [/auth\.setup\.ts/, /demo\.spec\.ts/, /evidencias\.spec\.ts/],
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
    {
      // Recorrido lento para grabar video: `npm run test:demo`.
      name: "demo",
      testMatch: /demo\.spec\.ts/,
      timeout: 5 * 60_000,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        video: { mode: "on", size: { width: 1280, height: 800 } },
      },
      dependencies: ["setup"],
    },
    {
      // Capturas y videos para docs/agentes/evidencias: `npm run test:evidencias`.
      name: "evidencias",
      testMatch: /evidencias\.spec\.ts/,
      timeout: 5 * 60_000,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, video: "off", screenshot: "off" },
      dependencies: ["setup"],
    },
  ],
});

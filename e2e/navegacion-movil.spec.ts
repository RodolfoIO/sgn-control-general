import { expect, test, type Page } from "@playwright/test";

import { ESTADO_SESION } from "./helpers";

// Móvil: el sidebar se convierte en un Sheet y necesita un disparador visible.
test.use({
  storageState: ESTADO_SESION("admin"),
  viewport: { width: 390, height: 844 },
});

const drawer = (page: Page) => page.locator('[data-mobile="true"]');

test("en móvil la hamburguesa abre el menú, navega y lo cierra", async ({ page }) => {
  await page.goto("/#/home");

  const trigger = page.getByTestId("mobile-nav-trigger");
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  const menu = drawer(page);
  await expect(menu).toBeVisible();

  // Los grupos empiezan colapsados: abre "General" y navega a Tickets.
  await menu.getByText("General", { exact: true }).click();
  await menu.getByRole("link", { name: "Tickets" }).click();

  await expect(page).toHaveURL(/#\/home\/tickets/);
  await expect(menu).toBeHidden();
});

test("en escritorio no se muestra la hamburguesa móvil", async ({ page }) => {
  await page.goto("/#/home");

  const trigger = page.getByTestId("mobile-nav-trigger");
  await expect(trigger).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });

  await expect(trigger).toBeHidden();
  await expect(page.getByText("Subgerencia de Gestión Nacional").first()).toBeVisible();
});

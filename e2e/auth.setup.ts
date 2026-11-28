import { expect, test as setup } from "@playwright/test";

import { CONTRASENA, CORREO, ESTADO_SESION, type Usuario } from "./helpers";

const USUARIOS: Usuario[] = ["admin", "region", "inventario", "sinasistente"];

// Inicia sesión una vez por usuario de prueba y guarda el storageState (Supabase guarda la
// sesión y la app el perfil en localStorage). Contraseña común: docs/agentes/entorno-local.md.
for (const usuario of USUARIOS) {
  setup(`iniciar sesión como ${usuario}`, async ({ page }) => {
    await page.goto("/#/login");
    await page.getByLabel("Correo").fill(CORREO[usuario]);
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await page.waitForURL(/#\/home/);
    await expect(page.getByText("Subgerencia de Gestión Nacional").first()).toBeVisible();
    await page.context().storageState({ path: ESTADO_SESION(usuario) });
  });
}

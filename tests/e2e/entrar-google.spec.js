// Pantalla de entrar con Google (la nube se simula: estado de cuentas con Google configurado).
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

const SIN_SESION = { cuentas: true, usuario: null, primerAdmin: false, google: true };

test.beforeEach(async ({ page }) => {
  await sinRedExterna(page);
});

test("entrar con Google es el botón principal y la contraseña queda plegada", async ({ page }, testInfo) => {
  await apisFalsas(page, { cuentas: SIN_SESION });
  await page.goto("/");
  const dialogo = page.locator("#cuenta-dialog");
  await expect(dialogo.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(dialogo.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
  await expect(dialogo.getByLabel("Contraseña")).toBeHidden();
  await dialogo.getByText("Entrar con contraseña (administración)").click();
  await expect(dialogo.getByLabel("Contraseña")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("entrar-google.png") });
  await dialogo.getByRole("button", { name: "Entrar con Google" }).click();
  await expect(page).toHaveURL(/\/api\/auth\/google$/);
});

test("al volver de Google sin invitación, explica qué hacer y limpia la dirección", async ({ page }) => {
  await apisFalsas(page, { cuentas: SIN_SESION });
  await page.goto("/?google=sin-invitacion");
  await expect(page.locator("#cuenta-dialog .status")).toContainText("Pide una invitación a quien administra Contraplano");
  await expect(page).toHaveURL(/\/$/);
});

test("la primera administradora puede crear su cuenta con Google", async ({ page }) => {
  await apisFalsas(page, { cuentas: { ...SIN_SESION, primerAdmin: true } });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Crea tu cuenta de administración" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Crear mi cuenta con Google" })).toBeVisible();
});

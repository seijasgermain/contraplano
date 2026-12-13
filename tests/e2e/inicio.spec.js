// La app abre bien, en teléfono y escritorio, con la nube simulada.
import { expect, test } from "@playwright/test";
import { apisFalsas, capturasActivas, sinRedExterna } from "./apis-falsas.js";

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("abre la app y consulta las claves y Drive en la nube", async ({ page }) => {
  const llamadas = await apisFalsas(page);
  await page.goto("/");
  await expect(page.locator("#project-title")).toHaveAttribute("title", "Proyecto sin título");
  for (const paso of ["Referencia", "Historia", "Propuesta", "Prompts", "Audio"]) {
    await expect(page.locator(".step", { hasText: paso })).toBeVisible();
  }
  await expect.poll(() => llamadas.map((llamada) => llamada.ruta)).toEqual(expect.arrayContaining(["/api/keys", "/api/drive/status"]));
});

test("el tipo de proyecto cambia el color de acento", async ({ page }) => {
  await apisFalsas(page);
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-project-kind", "narrative");
  await page.locator('input[name="project-kind"][value="music"]').check();
  await expect(page.locator("body")).toHaveAttribute("data-project-kind", "music");
});

test("el nombre del proyecto se ve arriba", async ({ page }) => {
  await apisFalsas(page);
  await page.goto("/");
  await page.getByPlaceholder("Proyecto sin título").fill("A las ocho no contesto");
  await expect(page.locator("#project-title")).toHaveAttribute("title", "A las ocho no contesto");
});

test("Ajustes abre y dice que las claves están en la nube", async ({ page }) => {
  await apisFalsas(page);
  await page.goto("/");
  await page.locator("#open-settings").click();
  await expect(page.locator("#settings-dialog")).toBeVisible();
  await expect(page.locator("#settings-dialog")).not.toContainText("Pega tu clave API");
});

test("captura de la pantalla de inicio", async ({ page }) => {
  test.skip(!capturasActivas, "Las capturas se comparan en GitHub");
  await apisFalsas(page);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("inicio.png");
});

// Zona Final: al quedar listo lo último, la app lleva sola a ver el resultado y exportar.
// La vista previa es el reproductor de capas dentro de la página; él arma el video (dist/exportar.js) sin IA.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

async function hastaCortes(page) {
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  // Recién escritos los prompts se abre el Reparto (paso obligatorio antes de los cortes); de ahí, a Cortes.
  await expect(page.locator("#cast-view")).toBeVisible();
  await page.evaluate(() => window.contraplano.setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible();
  // Sin narración: el video termina en Cortes.
  await page.evaluate(() => app().setStage("audio", true));
  await page.locator("#narration-mode label", { hasText: "Sin narración" }).click();
  await page.evaluate(() => app().setStage("prompts"));
}

test("al marcar el último corte lleva a Final, se ve el estado y se exporta el video", async ({ page }) => {
  await hastaCortes(page);
  await expect(page.locator('[data-step="final"]')).toBeEnabled();
  const cortes = await page.evaluate(() => app().state.plan.cuts.map(c => c.index));
  // Todos listos menos la imagen del último: sigue en Cortes.
  await page.evaluate((lista) => { for (const i of lista) { app().marcarUsado(i, "animation"); if (i !== lista[lista.length - 1]) app().marcarUsado(i, "image"); } }, cortes);
  expect(await page.evaluate(() => app().stage)).toBe("prompts");

  // El último: la app va sola a Final.
  await page.evaluate((i) => app().marcarUsado(i, "image"), cortes[cortes.length - 1]);
  await expect.poll(() => page.evaluate(() => app().stage)).toBe("final");
  await expect(page.locator("#final-view")).toBeVisible();
  await expect(page.locator("#final-view .final-chip").first()).toHaveText(cortes.length + " de " + cortes.length + " cortes");
  await expect(page.locator("#final-faltan")).toHaveCount(0);
  await expect(page.locator(".final-frame")).toHaveAttribute("src", /vista=final/);
  await expect(page.locator("#final-what")).toContainText("video 1080p");

  // Exportar en 720p con subtítulos: sin carpeta ni Drive, se descarga.
  await expect(page.locator("#final-export")).toBeEnabled();
  await expect.poll(() => page.frameLocator(".final-frame").locator("body.final").count()).toBe(1);
  await page.locator("#final-export").click();
  await expect(page.locator("#export-sheet")).toBeVisible();
  await page.locator("#export-quality").selectOption("720");
  await expect(page.locator("#export-sheet")).toBeVisible();
  const descarga = page.waitForEvent("download", { timeout: 60000 });
  await page.locator("#export-go").click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/-final-720p\.(mp4|webm)$/);
  await expect(page.locator("#final-result")).toBeVisible({ timeout: 60000 });
  await expect(page.locator("#final-result")).toContainText("Descargas");
  const ultima = await page.evaluate(() => app().state.final.ultima);
  expect(ultima.archivos[0].nombre).toMatch(/-final-720p\./);
  expect(ultima.firma.cortes).toBeTruthy();
  await expect(page.locator(".final-item", { hasText: "Última exportación" })).not.toContainText("ninguna");
  expect(await page.evaluate(() => app().state.final.opciones.calidad)).toBe(720);
});

test("Final se abre aunque falten cortes y dice cuáles, sin bloquear", async ({ page }) => {
  await hastaCortes(page);
  await page.locator('[data-step="final"]').click();
  await expect(page.locator("#final-view")).toBeVisible();
  await expect(page.locator("#final-faltan")).toContainText("Faltan los cortes");
  await expect(page.locator("#final-export")).toHaveText("Exportar igual");
  await expect(page.locator("#project-title-kind")).toHaveText("Final · ver y exportar");
  // «Ir» lleva al primer corte que falta.
  await page.locator("#final-faltan button").click();
  await expect.poll(() => page.evaluate(() => app().stage)).toBe("prompts");
  await expect(page.locator("#cut-screen")).toBeVisible();
});

// «Descargar guion» en el paso Guion: baja el .md con los tiempos exactos de los cortes y lo copia como texto.
// La "IA" es falsa (tests/e2e/apis-falsas.js), así que no hay gasto.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores).toEqual([]);
});

test("descargar el guion en .md con los tiempos de cada corte", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.contraplano.loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();

  const box = page.locator(".script-download");
  await expect(box).toBeVisible();
  await box.locator("summary").click();
  // Sin audio ni prompts todavía, esas casillas quedan apagadas y lo dicen.
  await expect(box.getByLabel("Música, narración, diálogo y efectos por corte")).toBeDisabled();
  await expect(box).toContainText("(aún no hay prompts)");

  const [descarga] = await Promise.all([page.waitForEvent("download"), box.getByRole("button", { name: "Descargar .md" }).click()]);
  expect(descarga.suggestedFilename()).toMatch(/-guion\.md$/);
  const texto = await (await import("node:fs/promises")).readFile(await descarga.path(), "utf8");
  const plan = await page.evaluate(() => window.contraplano.state.plan);
  expect(texto).toContain("# " + plan.title);
  expect(texto).toContain("- Estado · Aprobada");
  for (const cut of plan.cuts) expect(texto).toContain("### Corte " + cut.index + " · ");
  expect(texto.match(/^### Corte /gm)).toHaveLength(plan.cuts.length);
});

// Recorrido completo con el proyecto de ejemplo: historia → propuesta → prompts → marcar usado.
// La "IA" es falsa (tests/e2e/apis-falsas.js), así que no hay gasto.
import { expect, test } from "@playwright/test";
import { apisFalsas, capturasActivas, sinRedExterna } from "./apis-falsas.js";

async function hastaPrompts(page) {
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible();
}

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("del ejemplo a los prompts escritos por la IA", async ({ page }) => {
  const llamadas = await apisFalsas(page);
  await hastaPrompts(page);
  const total = await page.evaluate(() => app().state.plan.cuts.length);
  expect(total).toBeGreaterThan(0);
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toHaveText("Todos " + total);
  // Una sola llamada escribe los prompts. Si a la IA se le olvida la ropa del look, la app pide una segunda
  // solo para corregir la ropa (PR 60): el ejemplo falso no la trae, así que aquí hay dos.
  const ia = llamadas.filter((llamada) => llamada.ruta.startsWith("/api/ai/"));
  expect(ia.filter((llamada) => llamada.cuerpo.includes("Escribe los prompts finales")).length).toBe(1);
  expect(ia.filter((llamada) => !llamada.cuerpo.includes("Escribe los prompts finales")).every((llamada) => llamada.cuerpo.includes("Corrige la ropa"))).toBe(true);
  const prompts = await page.evaluate(() => app().state.prompts.map((prompt) => prompt.image));
  expect(prompts[0]).toContain("Cinematic still for cut 1");
});

test("cada corte se puede hacer por fuera: copiar prompt de imagen y de video", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  const total = await page.evaluate(() => app().state.plan.cuts.length);
  // Cuenta también los cortes plegados: cada uno tiene su botón de copiar.
  await expect(page.locator('button[aria-label^="Copiar prompt de imagen del corte"]')).toHaveCount(total);
  await page.getByRole("button", { name: "Video / animación" }).click();
  await expect(page.locator('button[aria-label^="Copiar prompt de video del corte"]')).toHaveCount(total);
});

test("marcar un prompt como usado se guarda y sigue tras recargar", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  const total = await page.evaluate(() => app().state.plan.cuts.length);
  await page.getByRole("button", { name: "Marcar como usado el prompt de imagen del corte 01" }).click();
  await expect(page.locator(".filter-chip", { hasText: "Usados" })).toHaveText("Usados 1");
  await expect(page.locator(".progress-box").first()).toContainText("1/" + total);
  const registro = await page.evaluate(() => app().state.promptLog["1:image"]);
  expect(registro.status).toBe("used");
  expect(registro.usedAt).toBeTruthy();

  await page.reload();
  await page.evaluate(() => app().setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Usados" })).toHaveText("Usados 1");
});

test("si la IA llega a su límite, la app lo explica y no se queda cargando", async ({ page }) => {
  await apisFalsas(page);
  await page.route("**/api/ai/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: " " + JSON.stringify({ error: { message: "" }, contraplanoStatus: 429 }) }));
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator("#prompts-gen-status")).toContainText("límite de uso");
  await expect(page.locator("#generate-prompts")).toBeEnabled();
});

test("captura de la lista de prompts", async ({ page }) => {
  test.skip(!capturasActivas, "Las capturas se comparan en GitHub");
  await apisFalsas(page);
  await hastaPrompts(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("prompts.png", { mask: [page.locator("time"), page.locator(".history-list")] });
});

test("Reparto es un paso propio con «Antes de generar»; Cortes solo lo recuerda en una línea", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  await expect(page.locator("#prompts-view #refs-card")).toHaveCount(0);
  await expect(page.locator(".cast-reminder")).toContainText("Antes de generar");
  await expect(page.locator('[data-badge="reparto"]')).toHaveText(/falta/);
  await page.locator(".cast-reminder").getByRole("button", { name: "Ir al Reparto" }).click();
  await expect(page.locator("#cast-view")).toBeVisible();
  await expect(page.locator("#cast-view #refs-card")).toBeVisible();
  await expect(page.locator("#cast-view #refs-pending")).toBeVisible();
  await expect(page.locator('[data-step="cast"]')).toHaveAttribute("aria-current", "step");
});

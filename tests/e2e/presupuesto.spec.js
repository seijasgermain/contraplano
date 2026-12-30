// Presupuesto de IA en Guion: sale de la propuesta, se aprueba con un botón antes de los prompts y Gastos IA lo compara.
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

async function hastaPropuesta(page) {
  await page.goto("/");
  await page.evaluate(() => window.contraplano.loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await expect(page.locator("#budget-card")).toBeVisible();
}

test("el presupuesto sale de la propuesta y se aprueba antes de los prompts", async ({ page }) => {
  await hastaPropuesta(page);
  const card = page.locator("#budget-card");
  // Antes de aprobar la propuesta se ve, pero todavía no se aprueba.
  await expect(card).toContainText("12 cortes");
  await expect(card).toContainText("Lo apruebas después de aprobar la propuesta");
  await expect(page.locator("#approve-budget")).toHaveCount(0);

  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await expect(card.locator(".badge")).toHaveText("Por aprobar");
  await expect(page.locator("#generate-prompts")).toBeHidden();
  const total = await page.locator("#budget-total").textContent();
  await expect(page.locator("#approve-budget")).toHaveText("Aprobar presupuesto · " + total);

  // Cambiar de modelo cambia el total al momento y queda como modelo para generar.
  await card.locator("summary", { hasText: "Modelos por tarea" }).click();
  await page.locator("#budget-model-video").selectOption("magi@1080p");
  await expect(page.locator("#budget-total")).not.toHaveText(total);
  expect(await page.evaluate(() => localStorage.getItem("contraplano:wave:video"))).toBe("magi");

  // Margen: con 0 fallos en todo, el total con margen es igual a la base.
  await card.locator("summary", { hasText: "Margen de error" }).click();
  for (const k of ["referencias", "imagen", "imagen", "video", "lipsync", "voces", "sonido"]) {
    await card.locator(".budget-margin-row", { has: page.locator(`[data-margin="${k}"]`) }).getByRole("button", { name: /^Menos/ }).click();
  }
  await expect(page.locator("#budget-total")).toHaveText(await page.locator("#budget-base").textContent());

  await page.locator("#approve-budget").click();
  await expect(page.locator("#budget-line")).toContainText("Aprobado");
  await expect(page.locator("#generate-prompts")).toBeVisible();
  const guardado = await page.evaluate(() => window.contraplano.state.budget);
  expect(guardado.aprobado.conMargen).toBe(guardado.aprobado.base);
  expect(guardado.margen.imagen).toBe(0);

  // Si cambia algo después, vuelve a pedir la aprobación.
  await page.locator("#budget-line").click();
  // La sección queda como la dejaste (abierta).
  await expect(page.locator('#budget-card details[data-fold="modelos"]')).toHaveAttribute("open", "");
  await page.locator("#budget-model-imagen").selectOption("nano-banana-pro@4k");
  await expect(page.locator("#budget-card .badge")).toHaveText("Cambió");
  await expect(page.locator("#budget-card .budget-warn")).toContainText("Cambió desde que lo aprobaste");
  await expect(page.locator("#generate-prompts")).toBeHidden();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  // Recién escritos los prompts se abre el Reparto (paso obligatorio antes de los cortes); de ahí, a Cortes.
  await expect(page.locator("#cast-view")).toBeVisible();
  await page.evaluate(() => window.contraplano.setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible();
});

test("Gastos IA compara lo gastado con el presupuesto aprobado", async ({ page }) => {
  await hastaPropuesta(page);
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.evaluate(() => {
    const s = window.contraplano.state;
    const en = new Date(Date.now() + 1000).toISOString();
    s.aiUsage.push({ at: en, provider: "wavespeed", model: "Nano Banana 2.1", purpose: "Imagen del corte 01", input: 1, output: 0, cost: 0.06, unit: "imágenes" });
    s.aiUsage.push({ at: en, provider: "wavespeed", model: "Nano Banana 2.1", purpose: "Imagen del corte 01", input: 1, output: 0, cost: 0.06, unit: "imágenes" });
  });
  await page.locator("#open-menu").click();
  await page.locator("#open-ai-usage").click();
  const caja = page.locator("#ai-budget");
  await expect(caja).toBeVisible();
  await expect(caja).toContainText("US$ 0,12 gastado de");
  await expect(caja.locator('[data-task="imagen"]')).toContainText("1 corte · 2 generaciones · 1 reintento de 2 previstos");
  await expect(caja).toContainText("Vas bajo la base");
});

test("los precios tienen fecha y fuente, y se pueden cambiar a mano", async ({ page }) => {
  await hastaPropuesta(page);
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  const base = await page.locator("#budget-base").textContent();
  await page.locator("#budget-prices").click();
  const fila = page.locator('#prices-dialog [data-key="wave:video:kling"]');
  await expect(fila.getByRole("link", { name: "fuente" })).toHaveAttribute("href", /wavespeed\.ai/);
  await fila.getByRole("button", { name: "Editar" }).click();
  await fila.locator('input[name="720p"]').fill("1");
  await fila.getByRole("button", { name: "Guardar" }).click();
  await expect(fila.locator(".badge")).toHaveText("tuyo");
  await expect(page.locator("#budget-base")).not.toHaveText(base);
  await fila.getByRole("button", { name: "Volver al de la fuente" }).click();
  await expect(page.locator("#budget-base")).toHaveText(base);
});

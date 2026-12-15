// El reproductor con capas (reproductor.html?demo=narrativo): voces con lipsync, narración, efectos y música de fondo.
// Todo el sonido se carga antes de reproducir; la música se estira, se divide y se deshace; lo elegido se guarda aparte.
import { test, expect } from "@playwright/test";

const R = (page, fn) => page.evaluate(fn);

test.beforeEach(async ({ page }) => {
  await page.goto("/reproductor.html?demo=narrativo");
  await expect(page.locator(".ab.music")).toHaveCount(1);
});

test("muestra las capas y carga todo el sonido antes de reproducir", async ({ page }) => {
  await expect(page.locator(".ab.voz")).toHaveCount(4);
  await expect(page.locator(".ab.narr").first()).toBeVisible();
  await expect(page.locator(".ab.sfx").first()).toBeVisible();
  await expect.poll(() => R(page, () => window.__reproductor.AU.jobs.size + window.__reproductor.AU.queue.length)).toBe(0);
  const listos = await R(page, () => window.__reproductor.AU.buf.size);
  const usados = await R(page, () => new Set(window.__reproductor.AU.blocks.map(b => b.key)).size);
  expect(listos).toBe(usados);
});

test("la música se elige, se divide en el cabezal, se deshace y se guarda", async ({ page }) => {
  await page.locator('.cut[data-i="3"]').click();
  await page.locator("#tool-music").click();
  await expect(page.locator("#ctx")).toContainText("Música");
  await page.locator("#tool-split").click();
  await expect(page.locator(".ab.music")).toHaveCount(2);
  const tramos = await R(page, () => window.__reproductor.data.audio.music.map(m => [m.start, m.end]));
  expect(tramos).toEqual([[0, 8.5], [8.5, 36]]);
  await page.locator("#undo").click();
  await expect(page.locator(".ab.music")).toHaveCount(1);
  await page.locator("#redo").click();
  await expect(page.locator(".ab.music")).toHaveCount(2);
});

test("los bloques con lipsync van pegados a su corte y la hoja del corte se abre abajo", async ({ page }) => {
  await page.locator(".ab.voz").first().click();
  await expect(page.locator("#ctx")).toContainText("pegado a su corte");
  await page.locator("#tool-done").click();
  await page.locator("#tool-cut").click();
  await expect(page.locator("#cut-name")).toContainText("Corte 01");
});

test("al reproducir, el reloj avanza y suenan los bloques agendados", async ({ page }) => {
  await expect.poll(() => R(page, () => window.__reproductor.AU.jobs.size + window.__reproductor.AU.queue.length)).toBe(0);
  await page.locator("#play").click();
  await expect.poll(() => R(page, () => window.__reproductor.S.t), { timeout: 5000 }).toBeGreaterThan(0.5);
  expect(await R(page, () => window.__reproductor.AU.nodes.length)).toBeGreaterThan(4);
  await page.locator("#play").click();
});

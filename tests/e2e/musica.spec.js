// Música de fondo: sin música, continua (callada en algunos cortes y con sentimientos) o por corte (piezas).
// Los efectos siguen por corte y cada corte puede ir «Sin efecto».
import { expect, test } from "@playwright/test";
import { apisFalsas, promptsFalsos, sinRedExterna } from "./apis-falsas.js";

// La IA del audio: el corte 3 sin música, una pieza nueva en el 4 y sentimientos.
function planDeAudio(cuerpo) {
  const indices = [...new Set([...cuerpo.matchAll(/\\?"index\\?":(\d+),\\?"escena/g)].map((m) => Number(m[1])))];
  return {
    soundtrack: "Soft piano",
    cuts: indices.map((index) => ({
      index, sfx: index === 2 ? "Door creak" : "", es: "", en: "", loop: false,
      music: index === 1 || index === 4 ? "new" : index === 3 ? "none" : "follow",
      musicPrompt: index === 1 ? "Soft piano" : index === 4 ? "Tense strings" : "",
      mood: index < 4 ? "nostalgica" : "suspenso",
    })),
  };
}

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page, { ia: (_p, cuerpo) => (cuerpo.includes("Prepara el audio") ? planDeAudio(cuerpo) : promptsFalsos(cuerpo)) });
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

async function hastaAudio(page) {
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
  await page.evaluate(() => app().setStage("audio", true));
  await page.locator("#prepare-audio").click();
  await expect(page.locator("#bg-music")).toBeVisible();
}

test("continua: se calla en los cortes elegidos y el sentimiento cambia por tramos", async ({ page }) => {
  await hastaAudio(page);
  await expect(page.locator('#music-mode input[value="continuous"]')).toBeChecked();
  // La IA dejó el corte 03 sin música y cambió de sentimiento en el 04.
  await expect(page.locator("#music-silent button", { hasText: "03" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#music-moods .mood-row")).toHaveCount(2);
  await page.locator("#music-silent button", { hasText: "05" }).click();
  await expect(page.locator("#music-silent button", { hasText: "05" })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => app().state.audio.plan.silent)).toEqual([3, 5]);
  await expect(page.locator('#music-strip .music-cell[data-on="false"]')).toHaveCount(2);
  await page.locator("#music-mood-add").click();
  await expect(page.locator("#music-moods .mood-row")).toHaveCount(3);
});

test("por corte: cada corte elige su música, las piezas salen del largo exacto, y un efecto se quita", async ({ page }) => {
  await hastaAudio(page);
  await page.locator("#music-mode label", { hasText: "Por corte" }).click();
  await expect(page.locator("#music-cuts .music-cut-row").first()).toBeVisible();
  await expect(page.locator("#music-of-3")).toHaveValue("none");
  await expect(page.locator(".music-piece").first()).toContainText("Cortes 01–02");
  await expect(page.locator('.music-piece[data-piece="music:4"]')).toBeVisible();
  // El corte 02 pasa a música nueva: aparece su pieza.
  await page.locator("#music-of-2").selectOption("new");
  await expect(page.locator('.music-piece[data-piece="music:2"]')).toBeVisible();
  await expect(page.locator(".music-piece").first()).toContainText("Corte 01");
  await expect(page.locator("#music-mood-4")).toHaveValue("suspenso");

  // Efectos: el corte 02 tiene uno; «Sin efecto» lo quita.
  await page.locator('[data-cut-index="2"] summary').click();
  await page.locator("#sfx-none-2").click();
  expect(await page.evaluate(() => app().state.audio.plan.cuts.find(c => c.index === 2).sfx)).toBe("");

  // Sin música: no hay prompts de música.
  await page.locator("#music-mode label", { hasText: "Sin música" }).click();
  await expect(page.locator("#music-strip")).toHaveCount(0);
  expect(await page.evaluate(() => app().state.audio.plan.musicMode)).toBe("none");
});

test("en la línea de tiempo la música va por piezas o callada en sus cortes, y un corte sin efecto no suena", async ({ page }) => {
  await hastaAudio(page);
  // Audios ya hechos (solo su ficha: el reproductor arma los bloques con ella).
  await page.evaluate(() => {
    const clips = app().state.audio.clips;
    for (const key of ["music", "music:1", "music:4", "sfx:2"]) clips[key] = { source: "upload", hash: "x", at: "", duration: 10, mime: "audio/wav" };
  });
  // Continua con el corte 03 callado: dos tramos de música.
  await page.locator("#music-silent button", { hasText: "05" }).click();
  const id = await page.evaluate(() => app().state.id);
  const tramos = async () => {
    const r = await page.context().newPage();
    await r.goto("/reproductor.html?p=" + id);
    await expect(r.locator(".ab.music").first()).toBeVisible();
    const n = await r.locator(".ab.music").count();
    const sfx = await r.locator('.ab[data-id="sfx:2"]').count();
    await r.close();
    return { n, sfx };
  };
  expect(await tramos()).toEqual({ n: 3, sfx: 1 });
  // Por corte: una pieza por cada música hecha (01–02 y 04–…).
  await page.locator("#music-mode label", { hasText: "Por corte" }).click();
  await page.locator('[data-cut-index="2"] summary').click();
  await page.locator("#sfx-none-2").click();
  expect(await tramos()).toEqual({ n: 2, sfx: 0 });
});

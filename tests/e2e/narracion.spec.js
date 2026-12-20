// Narración: sin narración (Audio opcional), por corte o continua (voz en off en párrafos sobre todo el video).
import { expect, test } from "@playwright/test";
import { apisFalsas, promptsFalsos, sinRedExterna } from "./apis-falsas.js";

const vozEnOff = { paragraphs: [{ cut: 1, es: "Nadie recuerda quién subió primero a la azotea aquella madrugada.", en: "Nobody remembers who went up to the roof first that morning." }, { cut: 5, es: "Tomi no la creyó.", en: "Tomi did not believe her." }] };

// Un WAV de 1 s en silencio, para subir como audio de un párrafo.
function wav(segundos = 1, muestras = 8000) {
  const n = Math.round(segundos * muestras);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(muestras, 24); b.writeUInt32LE(muestras * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page, { ia: (_proveedor, cuerpo) => (cuerpo.includes("voz en off continua") ? vozEnOff : promptsFalsos(cuerpo)) });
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
  await expect(page.locator("#narration-mode")).toBeVisible();
}

test("voz en off continua: la IA escribe párrafos, se ve si cabe y se sube el audio de un párrafo", async ({ page }) => {
  await hastaAudio(page);
  await page.locator("#narration-mode label", { hasText: "Continua" }).click();
  await expect(page.locator("#vo-es")).toBeVisible();
  await page.locator("#vo-write-es").click();
  await expect(page.locator("#vo-es .vo-box")).toHaveCount(2);
  await expect(page.locator("#vo-strip-es .vo-para")).toHaveCount(2);
  await expect(page.locator("#vo-es .vo-fit")).toContainText("de");
  await expect(page.locator("#vo-es .vo-box").first()).toContainText("Párrafo 1");
  expect(await page.evaluate(() => app().state.audio.narration)).toBe("continuous");
  expect(await page.evaluate(() => app().state.audio.voiceover.en.length)).toBe(2);
  // El segundo párrafo entra en el corte 05.
  await expect(page.locator("#vo-at-es-v2")).toHaveValue("5");

  // Subir un audio propio para el primer párrafo.
  await page.locator("#vo-file-es-v1").setInputFiles({ name: "parrafo-1.wav", mimeType: "audio/wav", buffer: wav(1) });
  await expect(page.locator('[data-clip="vo:es:v1"]')).toHaveAttribute("data-state", "ready");

  // En el reproductor, el párrafo con audio es un bloque libre de la capa Narración.
  const id = await page.evaluate(() => app().state.id);
  const reproductor = await page.context().newPage();
  await reproductor.goto("/reproductor.html?p=" + id);
  await expect(reproductor.locator('.ab[data-id="vo:es:v1"]')).toHaveCount(1);
  await expect(reproductor.locator('.ab[data-id="vo:es:v1"]')).toHaveClass(/narr/);
  await reproductor.close();

  // Agregar un párrafo a mano.
  await page.locator("#vo-add-es").click();
  await expect(page.locator("#vo-es .vo-box")).toHaveCount(3);
});

test("sin narración, Audio queda opcional y no cuenta como paso", async ({ page }) => {
  await hastaAudio(page);
  await page.locator("#narration-mode label", { hasText: "Sin narración" }).click();
  await expect(page.locator("#narration-mode")).toContainText("Sin narración: el video termina en Cortes");
  await expect(page.locator(".lang-panels")).toHaveCount(0);
  const paso = page.locator('[data-step="audio"]');
  await expect(paso).toHaveAttribute("data-optional", "");
  await expect(paso.locator(".step-badge")).toHaveText("opcional");
  await page.evaluate(() => app().setStage("prompts"));
  await expect(page.locator("#project-title-kind")).toContainText("de 4");
  // En Idea › Proyecto se ve lo mismo y se puede volver a «Por corte».
  await page.evaluate(() => app().setStage("reference"));
  await expect(page.locator("#project-card .idea-summary")).toContainText("sin narración");
  await page.locator("#project-card > .card-heading").click();
  await expect(page.locator('input[name="narration"][value="none"]')).toBeChecked();
  await page.locator("#narration-field label", { hasText: "Por corte" }).click();
  expect(await page.evaluate(() => app().state.audio.narration)).toBe("cut");
});

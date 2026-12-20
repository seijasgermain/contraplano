// Modo Serie, fase 1: la pestaña Diálogo del corte, el «cómo se dice», la voz del personaje y generar una línea.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

// Un WAV de 1 s en silencio con un tono corto: lo que "devuelve" ElevenLabs en la prueba.
function wav(segundos = 1, tasa = 8000) {
  const n = Math.round(segundos * tasa);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(tasa, 24); b.writeUInt32LE(tasa * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 3) * 8000), 44 + i * 2);
  return b;
}

async function hastaPrompts(page) {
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
}

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  testInfo.tts = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page);
  await page.route("**/api/ai/elevenlabs/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/v2/voices")) {
      return route.fulfill({ json: { voices: [{ voice_id: "VozLucia1234", name: "Lucía", labels: { gender: "female", age: "young" } }, { voice_id: "VozDani56789", name: "Dani", labels: {} }], has_more: false } });
    }
    if (url.pathname.includes("/v1/text-to-speech/")) {
      testInfo.tts.push({ ruta: url.pathname, cuerpo: JSON.parse(route.request().postData() || "{}") });
      return route.fulfill({ status: 200, contentType: "audio/wav", headers: { "character-cost": "30" }, body: wav(1.2) });
    }
    if (url.pathname.endsWith("/v1/user/subscription")) return route.fulfill({ json: { tier: "creator", character_count: 10, character_limit: 1000 } });
    return route.fulfill({ status: 404, json: { detail: "no simulado" } });
  });
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("el corte con diálogo muestra sus líneas y cómo decirlas para leer y para ElevenLabs", async ({ page }) => {
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-dialogo").click();
  const linea = page.locator(".dlg-line").first();
  await expect(linea).toContainText("Mara");
  await expect(linea).toContainText("Pensé que ya no llegaría");
  await expect(linea).toContainText("falta");

  // Cómo se dice: emoción, volumen y fuerza.
  await linea.locator(".dlg-line-head").click();
  await page.getByLabel("Emoción").selectOption("nervios");
  await page.getByLabel("Volumen").selectOption("bajo");
  await page.getByLabel("Fuerza en").fill("llegaría");
  await page.getByLabel("Fuerza en").press("Tab");
  await expect(page.locator(".dlg-version.read")).toContainText("Con nervios, voz baja. Fuerza en «llegaría».");
  await expect(page.locator(".dlg-version.eleven .dlg-eleven")).toHaveText("[nervous] [quietly] Pensé que ya no LLEGARÍA.");

  await page.getByRole("button", { name: "Para ElevenLabs", exact: true }).click();
  await expect(page.locator(".dlg-line").first().locator(".dlg-line-head .dlg-eleven")).toHaveText("[nervous] [quietly] Pensé que ya no LLEGARÍA.");

  // Se guarda en el proyecto.
  const guardado = await page.evaluate(() => app().state.audio.lines["10"][0].how);
  expect(guardado).toMatchObject({ emocion: "nervios", volumen: "bajo", fuerza: "llegaría" });
});

test("elegir la voz del personaje y generar la línea con ElevenLabs", async ({ page }, testInfo) => {
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-dialogo").click();
  await expect(page.locator(".dlg-novoice")).toContainText("Mara no tiene voz");
  await page.locator(".dlg-novoice").getByRole("button", { name: "Elegir voz" }).click();
  const picker = page.locator(".voice-picker");
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: "Lucía" }).click();
  await expect(picker).toBeHidden();
  await expect(page.locator(".dlg-novoice")).toHaveCount(0);

  await page.locator(".cut-bar").getByRole("button", { name: /Generar 1 línea/ }).click();
  await expect(page.locator(".dlg-line").first()).toContainText("generada");
  expect(testInfo.tts).toHaveLength(1);
  expect(testInfo.tts[0].ruta).toContain("/v1/text-to-speech/VozLucia1234");
  expect(testInfo.tts[0].cuerpo).toMatchObject({ model_id: "eleven_v4", voice_settings: { speed: 1 } });
  const clip = await page.evaluate(() => app().state.audio.clips["line:10:l1"]);
  expect(clip).toMatchObject({ source: "eleven", voice: "Lucía" });
  expect(clip.duration).toBeGreaterThan(1);
});

test("agregar una línea y abrir el teleprompter en modo ensayo", async ({ page }) => {
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-dialogo").click();
  await page.getByRole("button", { name: "Agregar una línea de diálogo" }).click();
  await page.locator("#dlg-text-l2").fill("Yo también lo pensé.");
  await page.locator("#dlg-text-l2").blur();
  await expect(page.locator(".dlg-line")).toHaveCount(2);
  await page.locator(".cut-bar").getByRole("button", { name: "Teleprompter" }).click();
  const tele = page.locator(".dlg-prompter");
  await expect(tele).toBeVisible();
  await expect(tele).toContainText("Leo a");
  await tele.getByLabel("Ensayar sin grabar").check();
  await tele.getByRole("button", { name: "Ensayar" }).click();
  await expect(tele.locator(".dlgp-tag")).toHaveText("ENSAYO", { timeout: 6000 });
  await expect(tele.locator(".dlgp-now")).toContainText("Pensé que ya no llegaría");
  await expect(tele).toContainText("Ensayo terminado.", { timeout: 15000 });
});

test("en un narrativo ya aprobado, el lipsync se activa y se quita desde la pestaña Diálogo", async ({ page }) => {
  await hastaPrompts(page);
  const n = await page.evaluate(() => app().state.plan.cuts.find((c) => !c.lipsync)?.index);
  expect(n).toBeTruthy();
  await page.locator(`.cut-row[data-cut-index="${n}"]`).click();
  await expect(page.locator("#cut-tab-lipsync")).toHaveCount(0);
  await page.locator("#cut-tab-dialogo").click();
  const casilla = page.getByLabel(/Lipsync en este corte/);
  await expect(casilla).not.toBeChecked();
  await casilla.check();
  await expect(page.locator("#cut-tab-lipsync")).toBeVisible();
  expect(await page.evaluate((i) => app().state.plan.cuts[i - 1].lipsync, n)).toBe(true);
  await page.getByLabel(/Lipsync en este corte/).uncheck();
  await expect(page.locator("#cut-tab-lipsync")).toHaveCount(0);
});
